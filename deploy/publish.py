#!/usr/bin/python3 -I
"""Forced SSH command for the mgpu-deploy account on Sacura (Python 3.12+)."""

import fcntl
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile
import tempfile

ROOT = Path("/srv/mgpu-voxels/www")
LIMIT = 32 * 1024 * 1024


def static_file(member, destination):
    path = Path(member.name)
    if path.is_absolute() or ".." in path.parts or member.issparse():
        raise ValueError(f"Invalid path or sparse file: {member.name}")
    if not (member.isfile() or member.isdir()):
        raise ValueError(f"Unsupported file type: {member.name}")
    return tarfile.data_filter(member, destination)


def main():
    command = os.environ.get("SSH_ORIGINAL_COMMAND", "")
    match = re.fullmatch(r"publish ([a-f0-9]{40}) ([a-f0-9]{64})", command)
    if not match:
        sys.exit("Expected publish <commit> <archive SHA-256>")
    commit, checksum = match.groups()
    archive = sys.stdin.buffer.read(LIMIT + 1)
    if len(archive) > LIMIT or hashlib.sha256(archive).hexdigest() != checksum:
        sys.exit("Oversized or incomplete upload")

    os.umask(0o022)
    with (ROOT / ".publish.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        with tempfile.TemporaryDirectory(dir=ROOT) as temp:
            staging = Path(temp)
            site = staging / "site"
            site.mkdir()
            with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as bundle:
                bundle.extractall(site, filter=static_file)
            if not (site / "index.html").is_file() or not (site / "assets").is_dir():
                sys.exit("Missing index.html or assets/")

            release = ROOT / f"release-{commit}-{staging.name}"
            site.rename(release)
            os.utime(release)
            link = staging / "next"
            link.symlink_to(release.name)
            link.replace(ROOT / "current")

        older = (p for p in ROOT.glob("release-*") if p != release)
        for old in sorted(older, key=lambda p: p.stat().st_mtime_ns, reverse=True)[2:]:
            shutil.rmtree(old)
    print(f"Published {commit}")


if __name__ == "__main__":
    main()
