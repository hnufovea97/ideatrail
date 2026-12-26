package mcpserver

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"net/http"
	"sync/atomic"
	"testing"
	"time"

	ic "ideatrail/engine/internal/crypto"
	gh "ideatrail/engine/internal/github"
	"ideatrail/engine/internal/record"
	"ideatrail/engine/internal/repo"
	"ideatrail/engine/internal/state"
	"ideatrail/engine/internal/testsrv"
)

const (
	fastIdle    = 2 * time.Millisecond
	idleSettle  = 100 * time.Millisecond // many fastIdle rounds: long enough to see a poll that must not happen
	idleTimeout = 5 * time.Second
)

// countInbox answers GET /v1/inbox with msgs and counts the reads.
func countInbox(e *env, msgs func() []any) *atomic.Int32 {
	var reads atomic.Int32
	e.srv.Handle("GET", "/v1/inbox", func(w http.ResponseWriter, r *http.Request, _ []byte, _ string) {
		reads.Add(1)
		testsrv.JSON(w, 200, map[string]any{"messages": msgs()})
	})
	return &reads
}

func noMessages() []any { return []any{} }

func eventually(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for end := time.Now().Add(idleTimeout); time.Now().Before(end); time.Sleep(fastIdle) {
		if ok() {
			return
		}
	}
	t.Fatal(what)
}

// First real use: the dashboard's "make the proof repo" button did nothing until the AI happened to
// call a tool, because only a tool call read the inbox once signup was over.
func TestDashboardGitHubRequestStartsWithoutAToolCall(t *testing.T) {
	e := newEnv(t, true)
	var shown atomic.Int32
	fakeGitHub(t, e, func(string) error { shown.Add(1); return nil })
	sendConnectRequest(t, e)

	e.e.idlePoll = fastIdle
	e.e.startBackground()

	eventually(t, "the GitHub code window never opened", func() bool { return shown.Load() == 1 })
	eventually(t, "GitHub was not linked", func() bool { return repo.Connected(e.e.Repo) && !e.e.connecting.Load() })
	if shown.Load() != 1 {
		t.Fatalf("code window opened %d times for one request", shown.Load())
	}
}

// sendConnectRequest puts one sealed connect_github message, as the dashboard sends it, in the inbox.
func sendConnectRequest(t *testing.T, e *env) *atomic.Int32 {
	t.Helper()
	acct, pub, _ := ic.GenerateKEMKey(rand.Reader)
	raw, _ := pub.MarshalBinary()
	_ = state.With(e.e.StateDir, func(s *state.State) error { s.AccountPub = ic.B64(raw); return nil })
	st, _ := state.Read(e.e.StateDir)
	id, _ := ic.NewID(rand.Reader)
	pt, _ := json.Marshal(map[string]any{"v": 1, "type": "connect_github", "issued_at": ic.FormatTime(time.Now())})
	sealed, err := ic.SealAuth(ic.KindEngineInbox, e.e.Keys.KEMPub, acct, ic.AAD{UserID: st.UserID, RecordID: id}, pt)
	if err != nil {
		t.Fatal(err)
	}
	return countInbox(e, func() []any { return []any{map[string]string{"msg_id": id, "sealed": ic.B64(sealed)}} })
}

// v0.1.0 stopped without a word when GitHub refused; the dashboard just kept waiting.
func TestFailedGitHubLoginTellsThePersonWhy(t *testing.T) {
	e := newEnv(t, true)
	fakeGitHub(t, e, func(string) error { return gh.ErrDenied })
	sendConnectRequest(t, e)
	told := make(chan string, 1)
	e.e.Notify = func(s string) { told <- s }
	e.e.idlePoll = fastIdle
	e.e.startBackground()
	select {
	case s := <-told:
		if s != msgGitHubDenied+msgGitHubTryAgain {
			t.Fatalf("%q", s)
		}
	case <-time.After(idleTimeout):
		t.Fatal("nothing was shown")
	}
}

// Two windows, two clicks: a second code would replace the first one on the clipboard.
func TestSecondWindowDoesNotOpenASecondGitHubLogin(t *testing.T) {
	e := newEnv(t, true)
	var shown atomic.Int32
	fakeGitHub(t, e, func(string) error { shown.Add(1); return nil })
	reads := sendConnectRequest(t, e)
	release, err := state.LockFile(e.e.StateDir, connectLock, time.Second) // the other window's login is running
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	e.e.idlePoll = fastIdle
	e.e.startBackground()
	eventually(t, "the request was never read", func() bool { return reads.Load() > 1 })
	time.Sleep(idleSettle)
	if n := shown.Load(); n != 0 {
		t.Fatalf("a second login opened %d code windows", n)
	}
}

func TestSecondWindowDoesNotRunTheSameImport(t *testing.T) {
	e := newEnv(t, true)
	release, err := state.LockFile(e.e.StateDir, importLock, time.Second) // the other window is importing
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	if err := record.StartImport(e.e.Record, []string{e.folder}); err != nil {
		t.Fatal(err)
	}
	e.e.resumeImport()
	eventually(t, "resumeImport did not finish", func() bool { return !e.e.importing.Load() })
	if st, _ := state.Read(e.e.StateDir); st.Import == nil || st.Import.Attempts != 0 {
		t.Fatalf("the import ran twice: %+v", st.Import)
	}
}

// A link upload that failed once left the dashboard "not linked" although the repo was ready.
func TestIdleWatcherRetriesAFailedLinkUpload(t *testing.T) {
	e := newEnv(t, true)
	fakeGitHub(t, e, func(string) error { return nil })
	if err := repo.Connect(context.Background(), e.e.Repo); err != nil {
		t.Fatal(err)
	}
	_ = state.With(e.e.StateDir, func(s *state.State) error { s.LinkPending = true; return nil })
	reads := countInbox(e, noMessages)
	e.e.idlePoll = fastIdle
	e.e.startBackground()
	eventually(t, "the link upload was not retried", func() bool { st, _ := state.Read(e.e.StateDir); return !st.LinkPending })
	if n := reads.Load(); n != 0 {
		t.Fatalf("the inbox was read %d times just to resend", n)
	}
}

// The approval of a new version must also arrive without a tool call.
func TestIdleWatcherPicksUpTheUpdateApproval(t *testing.T) {
	g := newGate(t)
	g.answer(t, "approved")
	g.e.idlePoll = fastIdle
	g.e.goSafe(func() { g.e.watchIdle(g.e.ctxBase()) })
	eventually(t, "the approval was never read", func() bool { s, _ := state.Read(g.e.StateDir); return s.ApprovedVersion == "0.2.0" })
}

// Every read costs the server a request and a row write, so the watcher asks only while the person
// may be answering something in the browser.
func TestIdleWatcherReadsTheInboxOnlyWhileTheBrowserMayAnswer(t *testing.T) {
	const approval = "01jcm3v8q7s2kx4f9d6b5n0tr0"
	setApproval := func(a state.Approval) func(*testing.T, *env) {
		return func(t *testing.T, e *env) {
			_ = state.With(e.e.StateDir, func(s *state.State) error {
				s.Approvals = map[string]state.Approval{approval: a}
				return nil
			})
		}
	}
	now := time.Now()
	for _, tc := range []struct {
		name           string
		paired, linked bool
		setup          func(*testing.T, *env)
		want           bool
	}{
		{"not paired", false, false, nil, false},
		{"GitHub not linked", true, false, nil, true},
		{"linked, nothing open", true, true, nil, false},
		{"linked, a request open", true, true, setApproval(state.Approval{Kind: "import", CreatedAt: ic.FormatTime(now)}), true},
		{"linked, the request answered", true, true, setApproval(state.Approval{Kind: "import", CreatedAt: ic.FormatTime(now), Done: true}), false},
		{"linked, the request expired", true, true, setApproval(state.Approval{Kind: "import", CreatedAt: ic.FormatTime(now.Add(-8 * 24 * time.Hour))}), false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			e := newEnv(t, tc.paired)
			if tc.linked {
				fakeGitHub(t, e, func(string) error { return nil })
				if err := repo.Connect(context.Background(), e.e.Repo); err != nil {
					t.Fatal(err)
				}
			}
			if tc.setup != nil {
				tc.setup(t, e)
			}
			reads := countInbox(e, noMessages)
			e.e.idlePoll = fastIdle
			e.e.startBackground()
			if tc.want {
				eventually(t, "the inbox was never read", func() bool { return reads.Load() > 0 })
				return
			}
			time.Sleep(idleSettle)
			if n := reads.Load(); n != 0 {
				t.Fatalf("the inbox was read %d times with nothing to wait for", n)
			}
		})
	}
}

// Several Claude Code windows run one engine each; one of them asks for the whole computer, and
// another takes over when it closes.
func TestOnlyOneEnginePerComputerWatchesTheInbox(t *testing.T) {
	e := newEnv(t, true)
	reads := countInbox(e, noMessages)
	release, err := state.LockFile(e.e.StateDir, idleLock, time.Second) // another window is watching
	if err != nil {
		t.Fatal(err)
	}
	e.e.idlePoll = fastIdle
	e.e.startBackground()
	time.Sleep(idleSettle)
	if n := reads.Load(); n != 0 {
		t.Fatalf("a second engine read the inbox %d times", n)
	}
	release()
	eventually(t, "no engine took over after the first one closed", func() bool { return reads.Load() > 0 })
}
