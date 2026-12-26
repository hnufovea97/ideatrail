package main

import (
	"context"
	"os/exec"
	"regexp"
	"strings"
	"time"
)

var deviceCodeRe = regexp.MustCompile(`^[A-Z0-9]{4}-[A-Z0-9]{4}$`)

const codeHelp = "이미 복사해 두었어요. 열린 GitHub 화면의 칸에 붙여 넣고(Cmd+V) [Continue], 이어서 [Authorize]를 눌러 주세요.\n\n" +
	"평소 쓰는 브라우저가 아니거나 GitHub 아이디가 다르면, 쓰는 브라우저에서 github.com/login/device 를 열고 붙여 넣어 주세요."

// showCode copies the GitHub device code to the clipboard and shows it in a dialog. The code is
// passed as an argument (never spliced into a script) and never reaches the AI.
func showCode(code string) error {
	if !deviceCodeRe.MatchString(code) {
		return errBadCode
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	cp := exec.CommandContext(ctx, "/usr/bin/pbcopy")
	cp.Stdin = strings.NewReader(code)
	_ = cp.Run()
	return dialog("GitHub 연결 코드: " + code + "\n\n" + codeHelp)
}

// showNotice shows one fixed sentence to the person (never through the AI).
func showNotice(text string) { _ = dialog(text) }

func dialog(text string) error {
	dlg := exec.Command("/usr/bin/osascript",
		"-e", "on run argv",
		"-e", `display dialog (item 1 of argv) buttons {"확인"} default button 1 with title "ideatrail" giving up after 600`,
		"-e", "end run", text)
	if err := dlg.Start(); err != nil {
		return err
	}
	go func() { _ = dlg.Wait() }() // reap it without blocking the engine while the dialog is open
	return nil
}
