package home

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestEnsureOwnerOnly(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "engine")
	if err := Ensure(dir); err != nil {
		t.Fatal(err)
	}
	fi, _ := os.Stat(dir)
	if fi.Mode().Perm() != 0o700 {
		t.Fatalf("perm %v", fi.Mode())
	}
}

func TestRefusesSyncthingFolder(t *testing.T) {
	root := t.TempDir()
	_ = os.Mkdir(filepath.Join(root, ".stfolder"), 0o700)
	err := Ensure(filepath.Join(root, "a", "ideatrail"))
	if !errors.Is(err, ErrSyncedFolder) {
		t.Fatalf("got %v", err)
	}
	// first real install: "inside a synced folder" alone did not say which folder to look at
	var se *SyncedError
	if !errors.As(err, &se) || se.Found != filepath.Join(root, ".stfolder") {
		t.Fatalf("the marker's path is missing: %v", err)
	}
}

func TestRefusesCloudLocations(t *testing.T) {
	fake := t.TempDir()
	t.Setenv("HOME", fake)
	paths := []string{
		filepath.Join(fake, "Library", "Mobile Documents", "com~apple~CloudDocs", "x"),
		filepath.Join(fake, "Library", "CloudStorage", "OneDrive-Personal", "x"),
		filepath.Join(fake, "Dropbox", "x"),
	}
	if runtime.GOOS == "darwin" { // Mac folders ignore case; Linux folders do not (CI ubuntu)
		paths = append(paths, filepath.Join(fake, "LIBRARY", "cloudstorage", "GoogleDrive", "x"))
	}
	for _, p := range paths {
		if ok, _ := Synced(p); !ok {
			t.Errorf("%s not detected", p)
		}
	}
	if ok, why := Synced(filepath.Join(fake, "Library", "Application Support", "ideatrail")); ok {
		t.Fatalf("false positive: %s", why)
	}
}

func TestRefusesOneDriveEnv(t *testing.T) {
	od := t.TempDir()
	t.Setenv("OneDrive", od)
	if ok, _ := Synced(filepath.Join(od, "Documents", "x")); !ok {
		t.Fatal("OneDrive env path not detected")
	}
}

func TestSymlinkIntoSyncedFolderIsDetected(t *testing.T) {
	root := t.TempDir()
	synced := filepath.Join(root, "synced")
	_ = os.MkdirAll(filepath.Join(synced, ".stfolder"), 0o700)
	link := filepath.Join(root, "innocent")
	if err := os.Symlink(synced, link); err != nil {
		t.Skip(err)
	}
	if ok, _ := Synced(filepath.Join(link, "ideatrail")); !ok {
		t.Fatal("symlink into synced folder not detected")
	}
}
