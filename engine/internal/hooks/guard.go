package hooks

import (
	"encoding/json"
	"io"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"

	"golang.org/x/text/unicode/norm"
)

// pathFields are the tool-input keys that name files or run commands; document text fields
// (content, new_string, old_string) are deliberately not scanned.
var pathFields = map[string]bool{"file_path": true, "path": true, "notebook_path": true, "pattern": true, "glob": true, "command": true}

// Guard returns exit code 2 when a tool call could reach the engine's own files. Best effort:
// unreadable input is blocked, and so is anything that names an engine folder in any spelling,
// opens a folder right above it, or sweeps the home folder. Other apps' folders and text that only
// looks like a path are let through — a guard that stops ordinary work gets switched off.
func Guard(r io.Reader, protected []string) int {
	in, ok := readGuardInput(r)
	if !ok {
		return 2
	}
	if in.ToolName == "Grep" {
		delete(in.ToolInput, "pattern") // text to look for, not a path
	}
	g := newGuard(protected, in.Cwd)
	var values []string
	collect(in.ToolInput, &values)
	for _, v := range values {
		if g.reaches(v) {
			return 2
		}
	}
	if _, isCommand := in.ToolInput["command"]; isCommand && g.isParent(g.cwd) {
		return 2 // a shell already standing right above the engine folder
	}
	if in.ToolName == "Grep" || in.ToolName == "Glob" {
		base := in.Cwd
		if p, ok := in.ToolInput["path"].(string); ok && p != "" {
			base = p
		}
		nb := trimSlash(normalize(base, g.rawHome)) + "/"
		for _, p := range g.protected {
			if nb == "/" || strings.HasPrefix(p+"/", nb) {
				return 2
			}
		}
	}
	return 0
}

// readGuardInput reads the whole hook input; too large or not JSON fails closed.
func readGuardInput(r io.Reader) (*hookInput, bool) {
	b, err := io.ReadAll(io.LimitReader(r, maxGuardInput+1))
	if err != nil || len(b) > maxGuardInput {
		return nil, false
	}
	var in hookInput
	if json.Unmarshal(b, &in) != nil {
		return nil, false
	}
	return &in, true
}

func collect(v any, out *[]string) {
	switch x := v.(type) {
	case map[string]any:
		for k, val := range x {
			if pathFields[k] {
				if s, ok := val.(string); ok {
					*out = append(*out, s)
				}
			}
			if k == "edits" { // MultiEdit
				collect(val, out)
			}
		}
	case []any:
		for _, e := range x {
			collect(e, out)
		}
	}
}

// guard holds every path normalized (see normalize).
type guard struct {
	rawHome     string
	home, cwd   string
	protected   []string
	names       []string // text that names an engine file wherever it appears
	parents     []string // folders between home and a protected one: opening them exposes it
	parentForms []string // spellings of the parents that are clear enough to match inside a command
}

func newGuard(protected []string, cwd string) guard {
	home, _ := os.UserHomeDir()
	g := guard{rawHome: home, home: trimSlash(normalize(home, home)), cwd: trimSlash(normalize(cwd, home)),
		names:       []string{"engine.key", "ideatrail-outbox", "ideatrail-github", norm.NFC.String("ideatrail-증명"), "application support/ideatrail"},
		parentForms: []string{"/application support"}}
	for _, v := range []string{"%localappdata%", "$env:localappdata", "$localappdata", "${localappdata}"} { // left unexpanded when the variable is not set here
		g.names = append(g.names, v+"/ideatrail")
	}
	for _, p := range protected {
		n := trimSlash(normalize(p, home))
		g.protected = append(g.protected, n)
		g.names = append(g.names, n)
		if !g.underHome(n) {
			continue
		}
		g.names = append(g.names, strings.TrimPrefix(n, g.home+"/"))
		for d := path.Dir(n); g.underHome(d); d = path.Dir(d) {
			if g.isParent(d) {
				continue
			}
			g.parents = append(g.parents, d)
			if rel := strings.TrimPrefix(d, g.home+"/"); strings.Contains(rel, "/") { // "library" alone is an ordinary word
				g.parentForms = append(g.parentForms, "/"+rel)
			}
		}
	}
	return g
}

func (g guard) underHome(p string) bool { return g.home != "" && strings.HasPrefix(p, g.home+"/") }

func (g guard) isParent(p string) bool {
	for _, d := range g.parents {
		if p == d {
			return true
		}
	}
	return false
}

func (g guard) named(n string) bool {
	for _, t := range g.names {
		if strings.Contains(n, t) {
			return true
		}
	}
	return joinedRe.MatchString(n)
}

// joinedRe: the folder given to a script in parts, as in join("Application Support", "IdeaTrail").
var joinedRe = regexp.MustCompile(`application support[\s,/+]+ideatrail`)

// spacedGlobRe: a wildcard after the space in the folder's name, which the word split would cut in two.
var spacedGlobRe = regexp.MustCompile(`/application [^\s/]*[*?\[{]`)

var stepUpRe = regexp.MustCompile(`(^|[^.])\.\.([^.\w]|$)`)

// sweepRe: commands that read a whole folder tree (or could: an interpreter).
var sweepRe = regexp.MustCompile(`(^|[\s;&|(/])(find|rg|fd|tree|tar|zip|rsync|ditto|du|python3?|node|perl|ruby)(\s|$)|\s-[a-z]{0,4}r[a-z]{0,4}(\s|$)|\s--recursive|(^|[\s;&|(/])cp\s+-[a-z]*a`)

// reaches reads the text three ways: as written (a backslash is a separator on Windows), with
// continued lines joined, and with the backslashes a shell drops removed.
func (g guard) reaches(v string) bool {
	joined := strings.NewReplacer("\\\r\n", "", "\\\n", "").Replace(v)
	for _, form := range []string{v, joined, strings.ReplaceAll(joined, `\`, "")} {
		if g.reachesForm(normalize(form, g.rawHome)) {
			return true
		}
	}
	return false
}

func (g guard) reachesForm(n string) bool {
	if g.named(n) || g.opensParent(n) || spacedGlobRe.MatchString(n) {
		return true
	}
	if stepUpRe.MatchString(n) { // cd into a neighbouring folder, then ".."
		for _, form := range g.parentForms {
			if strings.Contains(n, form+"/") {
				return true
			}
		}
	}
	words := strings.FieldsFunc(n, func(r rune) bool { return strings.ContainsRune(" \t\r\n;&|()=<>,", r) })
	atHome := g.cwd != "" && g.cwd == g.home
	for _, w := range words {
		if g.home != "" && path.Clean(w) == g.home {
			if sweepRe.MatchString(n) {
				return true
			}
			atHome = true // cd ~: later relative words start here
		}
	}
	for _, w := range words {
		if absRe.MatchString(w) {
			if g.leadsIn(w) {
				return true
			}
			continue
		}
		if g.cwd != "" && g.cwd != g.home && g.leadsIn(g.cwd+"/"+w) {
			return true
		}
		variable := leadingVarRe.FindString(w) // H=~ and then $H/...: it may hold the home folder
		w = strings.TrimLeft(strings.TrimPrefix(w, variable), "/")
		if atHome && w != "" && g.leadsIn(g.home+"/"+w) {
			// a bare word such as "library" is a folder only where the command opens or sweeps it
			if variable != "" || strings.ContainsAny(w, "/*?[{") || opensWord(n, w) || sweepRe.MatchString(n) {
				return true
			}
		}
	}
	return false
}

var leadingVarRe = regexp.MustCompile(`^\$(\{[^}]*\}|\w+)`)

// opensWord: the command changes into this very word.
func opensWord(n, w string) bool {
	return regexp.MustCompile(`(^|[^\w-])(cd|pushd|chdir)(\s+-\S*)*\s+` + regexp.QuoteMeta(w)).MatchString(n)
}

// opensParent: a folder right above an engine folder is named as the end of a path, or the next
// part of the path could turn into the engine folder.
func (g guard) opensParent(n string) bool {
	for _, form := range g.parentForms {
		for rest := n; ; {
			i := strings.Index(rest, form)
			if i < 0 {
				break
			}
			rest = rest[i+len(form):]
			if rest == "" || strings.ContainsRune(" \t\r\n;&|)", rune(rest[0])) {
				return true
			}
			if rest[0] != '/' {
				continue
			}
			tail := rest[1:]
			if j := strings.IndexAny(tail, " \t\r\n;&|)"); j >= 0 {
				tail = tail[:j]
			}
			next, _, _ := strings.Cut(tail, "/")
			if next == "" || next == "." || strings.HasPrefix(next, "$") || strings.Contains("/"+tail+"/", "/../") {
				return true
			}
			if strings.ContainsAny(next, "*?[{") {
				for _, p := range g.protected {
					if next == "**" || partMatches(next, path.Base(p)) {
						return true
					}
				}
			}
		}
	}
	return false
}

// leadsIn: the absolute word is an engine folder, a folder right above it, or a wildcard that could
// expand into it.
func (g guard) leadsIn(w string) bool {
	c := path.Clean(w)
	if g.isParent(c) {
		return true
	}
	for _, p := range g.protected {
		if c == p || strings.HasPrefix(c, p+"/") {
			return true
		}
		if strings.ContainsAny(c, "*?[{") && g.expandsInto(c, p) {
			return true
		}
	}
	return false
}

// expandsInto compares part by part. A pattern that stops above home (a "/**" comment, a regular
// expression whose backslashes became slashes) says nothing about the engine folder.
func (g guard) expandsInto(pattern, p string) bool {
	ws, ps := strings.Split(trimSlash(pattern), "/")[1:], strings.Split(p, "/")[1:]
	if len(ws) < strings.Count(g.home, "/") {
		return false
	}
	for i := 0; i < len(ws) && i < len(ps); i++ {
		if ws[i] == "**" {
			return true
		}
		if !partMatches(ws[i], ps[i]) {
			return false
		}
		if strings.Contains(ws[i], "{") {
			return true // a brace may hold slashes: the parts after it cannot be compared
		}
	}
	return true
}

func partMatches(pattern, name string) bool {
	if i := strings.IndexAny(pattern, "{["); i >= 0 { // {a,b} and [!x] are not evaluated (shells differ from Go): the text before them decides
		pattern = pattern[:i] + "*"
	}
	ok, err := path.Match(pattern, name)
	return ok || err != nil // unreadable pattern: assume it matches
}

var absRe = regexp.MustCompile(`^([a-z]:)?/`) // "/x" or "c:/x"

func trimSlash(s string) string { return strings.TrimRight(s, "/") }

var (
	envRe   = regexp.MustCompile(`(?i)(\$\{home\}|\$home\b|%userprofile%|\$env:userprofile\b)`)
	tildeRe = regexp.MustCompile(`(^|[\s=:(])~([^/\s;&|)]*)`)
	localRe = regexp.MustCompile(`(?i)(%localappdata%|\$env:localappdata\b|\$\{localappdata\}|\$localappdata\b)`)
)

// normalize lowercases, NFC-folds, strips quotes/escapes, unifies separators and expands home
// spellings so `"~/Library/Application\ Support/IdeaTrail"` matches the real path.
func normalize(s, home string) string {
	s = norm.NFC.String(s)
	s = strings.NewReplacer(`\ `, " ", `"`, "", `'`, "", "`", "").Replace(s)
	s = strings.ReplaceAll(s, `\`, "/")
	if home != "" {
		h := strings.ReplaceAll(home, `\`, "/")
		s = envRe.ReplaceAllLiteralString(s, h)
		if local := os.Getenv("LOCALAPPDATA"); local != "" {
			s = localRe.ReplaceAllLiteralString(s, strings.ReplaceAll(local, `\`, "/"))
		}
		s = tildeRe.ReplaceAllStringFunc(s, func(m string) string {
			i := strings.IndexByte(m, '~')
			if user := m[i+1:]; user != "" && !strings.EqualFold(user, filepath.Base(home)) {
				return m // "~30 seconds", another account
			}
			return m[:i] + h
		})
	}
	s = strings.ToLower(s)
	for strings.Contains(s, "//") {
		s = strings.ReplaceAll(s, "//", "/")
	}
	return s
}
