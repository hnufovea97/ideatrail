package mcpserver

import (
	"context"
	"time"

	"ideatrail/engine/internal/inbox"
	"ideatrail/engine/internal/record"
	"ideatrail/engine/internal/repo"
	"ideatrail/engine/internal/state"
)

const (
	// defaultIdlePoll: each read costs the server one request and one row write (free plan: 100,000
	// of each a day), so it is slower than the signup watcher and runs only while waitingForBrowser.
	defaultIdlePoll = 30 * time.Second
	idleSendEvery   = 10 // retry unsent work every this many rounds (5 minutes): each try counts toward the server's write caps
	idleLock        = "inbox-watch.lock"
	connectLock     = "github-connect.lock"
	importLock      = "import-run.lock"
)

// startBackground runs what must not wait for a tool call: the update request and the idle watcher.
func (e *Engine) startBackground() {
	e.goSafe(func() {
		sctx, cancel := context.WithTimeout(e.ctxBase(), backgroundBudget)
		defer cancel()
		e.StartUpdateGate(sctx)
	})
	e.goSafe(func() { e.watchIdle(e.ctxBase()) })
}

// watchIdle picks up what the person does on the dashboard while no tool is being called: without
// it the dashboard's GitHub button did nothing until the AI next used a tool. One engine per
// computer watches (the lock is free again when its process ends).
func (e *Engine) watchIdle(ctx context.Context) {
	every := e.idlePoll
	if every == 0 {
		every = defaultIdlePoll
	}
	t := time.NewTicker(every)
	defer t.Stop()
	var release func()
	defer func() {
		if release != nil {
			release()
		}
	}()
	for round := 1; ; round++ {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
		_, blocked := e.updateBlock()
		if release == nil {
			r, err := state.LockFile(e.StateDir, idleLock, 0)
			if err != nil {
				continue // another engine on this computer is watching
			}
			release = r
		}
		switch {
		case e.waitingForBrowser(blocked) && e.pollOnce(ctx) > 0:
			e.tickOnce(ctx)
		case !blocked && round%idleSendEvery == 0 && e.unsent():
			e.sendOnce(ctx)
		}
		if blocked { // it only reads its own update answer: an approved engine must be able to take the watch
			release()
			release = nil
		}
	}
}

// waitingForBrowser: the dashboard may still send something this engine should act on soon — the
// GitHub link is not made yet, or a request is open (while blocked: the update request only).
// Anything else waits for the next tool call.
func (e *Engine) waitingForBrowser(blocked bool) bool {
	st, err := state.Read(e.StateDir)
	if err != nil || st.UserID == "" || st.AccountPub == "" || e.connecting.Load() {
		return false
	}
	if !blocked && !repo.Connected(e.Repo) {
		return true
	}
	for _, a := range st.Approvals {
		if !a.Done && !inbox.Expired(a, time.Now()) && (!blocked || a.Kind == "update") {
			return true
		}
	}
	return false
}

// unsent: something finished on this computer has not reached the server or GitHub yet.
func (e *Engine) unsent() bool {
	st, err := state.Read(e.StateDir)
	if err != nil || st.UserID == "" || e.connecting.Load() {
		return false
	}
	return st.LinkPending || len(st.PendingUploads) > 0 || (repo.Connected(e.Repo) && !repo.OutboxEmpty(e.Repo))
}

// sendOnce sends what is waiting and nothing else: a full Tick would also restart a stopped import,
// and an import gives up after a few attempts.
func (e *Engine) sendOnce(ctx context.Context) {
	if !e.bg.TryLock() {
		return
	}
	defer e.bg.Unlock()
	sctx, cancel := context.WithTimeout(ctx, backgroundBudget)
	defer cancel()
	record.Flush(sctx, e.Record)
	_ = repo.RetryStorageLink(sctx, e.Repo)
	_, _ = repo.PushOutbox(sctx, e.Repo)
}
