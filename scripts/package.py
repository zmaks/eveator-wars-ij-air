"""Build the reproducible CLI archive and update its checksums in the plugin manifest."""
import gzip
import hashlib
import json
from pathlib import Path
import tarfile

root = Path(__file__).resolve().parents[1]
plugin = root / "plugins" / "elevator-wars"
source = plugin / "apps" / "elevator-wars"
files = ["elevator-wars", "cli.mjs", "engine.mjs", "arena.mjs", "server.mjs", "scene.mjs", "radio.mjs"]
output = root / "dist" / "elevator-wars.tar.gz"
output.parent.mkdir(exist_ok=True)
with output.open("wb") as raw, gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) as stream:
    with tarfile.open(mode="w", fileobj=stream, format=tarfile.USTAR_FORMAT) as archive:
        for name in files:
            path = source / name
            info = tarfile.TarInfo(name)
            info.mode = 0o755 if name == "elevator-wars" else 0o644
            info.size = path.stat().st_size
            with path.open("rb") as data:
                archive.addfile(info, data)

digest = hashlib.sha256(output.read_bytes()).hexdigest()
version = json.loads((root / "registry.json").read_text())["plugins"][0]["version"]
artifact = {
    "archive": f"https://github.com/zmaks/eveator-wars-ij-air/releases/download/v{version}/elevator-wars.tar.gz",
    "sha256": digest,
    "cmd": "elevator-wars",
    "requiredFiles": files,
}
manifest = {
    "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    "name": "elevator-wars",
    "version": version,
    "extensions": {
        "com.jetbrains.presentation": {"displayName": "Elevator Wars"},
        "com.jetbrains.distribution": {
            "schemaVersion": 1,
            "tools": [{
                "id": "io.github.zmaks.elevator-wars",
                "version": version,
                "binary": {os + "-" + arch: artifact for os in ("darwin", "linux") for arch in ("aarch64", "x86_64")},
            }],
        },
    },
}
(plugin / "plugin.json").write_text(json.dumps(manifest, indent=2) + "\n")
print(digest, output)
