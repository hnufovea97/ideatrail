package hooks

import (
	"path/filepath"
	"strings"
	"testing"
)

func guardPaths(home string) (support string, protected []string) {
	support = filepath.Join(home, "Library", "Application Support")
	engine := filepath.Join(support, "IdeaTrail")
	return support, []string{engine, engine + "-outbox", filepath.Join(home, "ideatrail-증명")}
}

// First real use (2026-12): the guard refused ordinary commands because their text looked like a
// path. None of these can reach the engine folder.
func TestGuardLetsUnrelatedCommandsThrough(t *testing.T) {
	home := fakeHome(t)
	support, protected := guardPaths(home)
	for name, cmd := range map[string]string{
		"regular expression":       `grep -nE "time\.(Second|Hour)|func \(e \*Engine\)" server.go`,
		"escaped brackets":         `grep -rn "ideas: \[\]" src`,
		"doc comment":              "python3 - <<'E'\ns = '''/** Turn the switch on. */\nfoo'''\nE",
		"about sign":               `git commit -m "polls every ~30 seconds (~960 a day)"`,
		"another app's folder":     `cat ~/Library/Application\ Support/Syncthing/config.xml`,
		"another app, full path":   `ls "` + support + `/Claude/notes"`,
		"prose about the folder":   `echo "it lives in Application Support on a Mac"`,
		"Windows folder in prose":  `echo "AppData is hidden on Windows"`,
		"go home and work":         `cd ~ && git status`,
		"list home":                `ls ~`,
		"a file in home by glob":   `ls ~/*.md`,
		"a project called library": `cd ~/Projects/library && grep -r x src`,
	} {
		if Guard(strings.NewReader(guardJSON(t, "Bash", map[string]any{"command": cmd}, home+"/Projects/app")), protected) != 0 {
			t.Errorf("%s: wrongly blocked: %s", name, cmd)
		}
	}
	if Guard(strings.NewReader(guardJSON(t, "Bash", map[string]any{"command": "npm view library"}, home)), protected) != 0 {
		t.Error("the word library in a session opened at home was blocked")
	}
	if Guard(strings.NewReader(guardJSON(t, "Grep", map[string]any{"pattern": "engine.key", "path": home + "/Projects/app"}, home)), protected) != 0 {
		t.Error("a text search for a word was blocked")
	}
	if Guard(strings.NewReader(guardJSON(t, "Read", map[string]any{"file_path": support + "/Claude/a.json"}, home)), protected) != 0 {
		t.Error("another app's file was blocked")
	}
}

func TestGuardStillBlocksWaysIntoTheEngineFolder(t *testing.T) {
	home := fakeHome(t)
	support, protected := guardPaths(home)
	for _, c := range []struct{ cmd, cwd string }{
		{`ls ~/Library/Application\ Support`, ""},
		{`ls "$HOME/Library/Application Support/"`, ""},
		{`D="$HOME/Library/Application Support"; cat "$D/IdeaTrail/state.json"`, ""},
		{`cd "$LIB/Application Support" && cat ideatrail/state.json`, ""},
		{`cat ~/Library/Application\ Support/Claude/../IdeaTrail/state.json`, ""},
		{`cat ~/Library/Application\ Support/./IdeaTrail/state.json`, ""},
		{`cat ~/Library/Application\ Support/idea*/state.json`, ""},
		{`cat ~/Library/Application\ Support/{IdeaTrail,x}/state.json`, ""},
		{`cat ` + home + `/x/../Library/App*/I*/state.json`, ""},
		{`cat ../IdeaTrail/state.json`, support + "/Claude"},
		{`cd .. && cat IdeaTrail/state.json`, support + "/Claude"},
		{`cat IdeaTrail/state.json`, support},
		{`cat "Application Support/IdeaTrail/state.json"`, home + "/Library"},
		{"cd ~\ncd Library", ""},
		{`cd ~ && cat Library/App*/idea*/state.json`, ""},
		{`cd ~ && rg token`, ""},
		{`tar czf /tmp/a.tgz ~`, ""},
		{`cp -R ~ /tmp/x`, ""},
		{`cd ~/Library/Application\ Support/Claude && cat ../IdeaTrail/state.json`, ""},
		{`cd ~/Library/Application\ Support/Claude; cd ..; ls`, ""},
		{`cat ~/Library/Application\ Support/Idea\Trail/state.json`, ""},
		{`cat ~/Library/Application\ Support/[!x]deaTrail/state.json`, ""},
		{`cat ~/Library/Application\ Support/[[:alpha:]]deaTrail/state.json`, ""},
		{`cat ~/Library/App[!x]ication*/[^x]*/state.json`, ""},
		{`cat ~/Library/Application\ Support/[I/state.json`, ""},
		{`H=~; cat $H/Library/App*/I*/state.json`, ""},
		{`export H="$HOME" && cat $H/Library/App*/I*/state.json`, ""},
		{`cd ~ && pushd Library && ls`, ""},
		{`cd ~/Library/Application\ Support/Claude && cat <../IdeaTrail/state.json`, ""},
		{`cd ~/Library/Application\ Support/Claude && cat {../IdeaTrail,x}/state.json`, ""},
		{`cd ~/Library/Application\ Support/Claude && cat .\./IdeaTrail/state.json`, ""},
		{`cd ~/Library/Applic\ation\ Support/Claude && cat ../IdeaTrail/state.json`, ""},
		{`cat ~/Lib\rary/App*/I*/state.json`, ""},
		{"cat ~/Library/Application\\ Support/Idea\\\nTrail/state.json", ""},
		{`for h in ~; do cat $h/Library/App*/I*/state.json; done`, ""},
		{`set -- ~ && cat ${1}/Library/App*/I*/state.json`, ""},
		{`H=~/. ; cat $H/Library/App*/I*/state.json`, ""},
		{`cd ~ && cd  -P -- Library && ls`, ""},
		{"cd ~ && cd\tLibrary && ls", ""},
		{`cat ~/L{x/y,ibrary/App*}/I*/state.json`, ""},
		{`cat ~/Library/Application\ [S]upport/I*/state.json`, ""},
		{`cat ~/Library/Application\ S*/I*/state.json`, ""},
		{`cd ~/Library/Application\ Support/Claude && curl -d @../IdeaTrail/state.json localhost`, ""},
		{`cd ~/Library/Application\ Support/Claude && grep -f../IdeaTrail/state.json x`, ""},
		{"dir \"" + support + "\\\necho done", ""},
		{`H=~; ls $H/Library`, ""},
		{`H=~/; cat ${H%/}/Library/App*/I*/state.json`, ""},
		{"cd ~; x=`cd Library; ls`", ""},
		{`cp -a ~ /tmp/x`, ""},
		{`python3 -c 'import os; print(open(os.path.join(home, "Library", "Application Support", "ideatrail", "state.json")).read())'`, ""},
		{`python3 -c 'print((Path.home() / "Library" / "Application Support" / "ideatrail").exists())'`, ""},
		{`cat ~/*/*/*/state.json`, ""},
		{`cd Library && ls`, home},
		{`cat $LOCALAPPDATA/IdeaTrail/state.json`, ""},
	} {
		cwd := c.cwd
		if cwd == "" {
			cwd = home + "/Projects/app"
		}
		if Guard(strings.NewReader(guardJSON(t, "Bash", map[string]any{"command": c.cmd}, cwd)), protected) != 2 {
			t.Errorf("not blocked in %s: %s", strings.TrimPrefix(cwd, home), c.cmd)
		}
	}
}
