// Package hooks implements the Claude Code hook commands. Hooks read local files only — never the
// network (spec §2) — and print only fixed sentences.
package hooks

import (
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"ideatrail/engine/internal/state"
	"ideatrail/engine/internal/update"
)

const (
	GuardMessage  = "ideatrail: 기록 도우미의 보관 폴더는 열 수 없어요. 기록을 지키려고 막아 두었어요."
	maxInput      = 1 << 20
	maxGuardInput = 64 << 20
	markerTTL     = 7 * 24 * time.Hour
	scanBudget    = 2 * time.Second
	maxScanFiles  = 20000
)

const (
	msgBeforeSignup = "ideatrail: 아직 가입 전이에요. 처음 기록할 때 브라우저에 가입 창이 열려요(약 5분)."
	msgBlocked      = "ideatrail: 지금은 서버가 기록을 받지 않아요. 기록 도우미를 업데이트해 주세요."
)

// stopReason asks once whether to keep the session's unrecorded changes.
func stopReason(n int) string {
	return "아직 기록하지 않은 변경이 " + strconv.Itoa(n) + "건 있어요. ideatrail에 남길까요?"
}

var sessionRe = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

type hookInput struct {
	SessionID      string         `json:"session_id"`
	ToolName       string         `json:"tool_name"`
	ToolInput      map[string]any `json:"tool_input"`
	Cwd            string         `json:"cwd"`
	StopHookActive bool           `json:"stop_hook_active"`
}

func readInput(r io.Reader) (*hookInput, bool) {
	var in hookInput
	if err := json.NewDecoder(io.LimitReader(r, maxInput)).Decode(&in); err != nil {
		return nil, false
	}
	return &in, true
}

// SessionStart remembers when the session began (for the stop hook) and returns at most one
// fixed line for Claude's context.
func SessionStart(r io.Reader, stateDir string) string {
	in, ok := readInput(r)
	if !ok || !sessionRe.MatchString(in.SessionID) {
		return ""
	}
	dir := filepath.Join(stateDir, "sessions")
	_ = os.MkdirAll(dir, 0o700)
	prune(dir)
	_ = os.WriteFile(filepath.Join(dir, in.SessionID+".start"), []byte(strconv.FormatInt(time.Now().Unix(), 10)), 0o600)
	st, err := state.Read(stateDir)
	switch {
	case err != nil:
		return ""
	case st.UserID == "" || st.AccountPub == "":
		return msgBeforeSignup
	case st.UpdatePending != nil:
		return update.BlockLine(st.UpdatePending)
	case st.Blocked != "":
		return msgBlocked
	}
	return ""
}

// Stop asks once per session whether to record unrecorded changes in this project's folder.
// Returns the JSON to print (empty for nothing).
func Stop(r io.Reader, stateDir string) string {
	in, ok := readInput(r)
	if !ok || in.StopHookActive || !sessionRe.MatchString(in.SessionID) {
		return ""
	}
	dir := filepath.Join(stateDir, "sessions")
	startRaw, err := os.ReadFile(filepath.Join(dir, in.SessionID+".start"))
	if err != nil {
		return "" // no baseline: say nothing
	}
	f, err := os.OpenFile(filepath.Join(dir, in.SessionID+".stop"), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil { // already asked (or cannot record that we asked): stay silent
		return ""
	}
	_ = f.Close()
	start, err := strconv.ParseInt(strings.TrimSpace(string(startRaw)), 10, 64)
	if err != nil {
		return ""
	}
	st, err := state.Read(stateDir)
	if err != nil {
		return ""
	}
	folder, root := folderFor(st, in.Cwd)
	if folder == "" {
		return ""
	}
	since := time.Unix(start, 0)
	if t, err := time.Parse(time.RFC3339, st.Roots[root].LastRecordAt); err == nil && t.After(since) {
		since = t
	}
	n := changedSince(folder, since)
	if n == 0 {
		return ""
	}
	b, _ := json.Marshal(map[string]string{"decision": "block", "reason": stopReason(n)})
	return string(b)
}

func folderFor(st *state.State, cwd string) (string, string) {
	real, err := filepath.EvalSymlinks(cwd)
	if err != nil {
		return "", ""
	}
	best, root := "", ""
	for f, id := range st.Folders {
		if (real == f || strings.HasPrefix(real, f+string(filepath.Separator))) && len(f) > len(best) {
			best, root = f, id
		}
	}
	return best, root
}

func changedSince(folder string, since time.Time) int {
	deadline := time.Now().Add(scanBudget)
	n, seen := 0, 0
	_ = filepath.WalkDir(folder, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if seen++; seen > maxScanFiles || time.Now().After(deadline) {
			return filepath.SkipAll
		}
		if d.IsDir() && (d.Name() == ".git" || d.Name() == "node_modules" || strings.HasPrefix(d.Name(), ".")) && p != folder {
			return filepath.SkipDir
		}
		if d.Type().IsRegular() {
			if fi, err := d.Info(); err == nil && fi.ModTime().After(since) {
				n++
			}
		}
		return nil
	})
	return n
}

func prune(dir string) {
	es, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, e := range es {
		if fi, err := e.Info(); err == nil && time.Since(fi.ModTime()) > markerTTL {
			_ = os.Remove(filepath.Join(dir, e.Name()))
		}
	}
}
