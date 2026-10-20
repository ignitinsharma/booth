"""Unit checks for the upload primitives (AWS.md §12: magic bytes, names, prefix)."""
import pytest

from app.config import _normalize_prefix
from app.services import uploads

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 24
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 28
WEBP = b"RIFF\x00\x00\x00\x00WEBP" + b"\x00" * 20
HEIC = b"\x00\x00\x00\x18ftypheic" + b"\x00" * 20
M4A = b"\x00\x00\x00\x18ftypM4A " + b"\x00" * 20
OGG = b"OggS" + b"\x00" * 28
WAV = b"RIFF\x00\x00\x00\x00WAVE" + b"\x00" * 20
WEBM = b"\x1aE\xdf\xa3" + b"\x00" * 28
MP3 = b"ID3" + b"\x00" * 29
AAC = b"\xff\xf1" + b"\x00" * 30


@pytest.mark.parametrize("content_type,head", [
    ("image/png", PNG), ("image/jpeg", JPEG), ("image/webp", WEBP), ("image/heic", HEIC),
    ("audio/mp4", M4A), ("audio/ogg", OGG), ("audio/wav", WAV), ("audio/webm", WEBM),
    ("audio/mpeg", MP3), ("audio/aac", AAC),
])
def test_magic_bytes_accept(content_type, head):
    assert uploads.check_magic(content_type, head)


def test_magic_bytes_reject_renamed_file():
    assert not uploads.check_magic("image/png", JPEG)
    assert not uploads.check_magic("image/jpeg", PNG)
    assert not uploads.check_magic("image/png", b"<html>not an image</html>")
    assert not uploads.check_magic("audio/webm", OGG)


def test_content_type_normalization():
    assert uploads.normalize_content_type("audio/webm;codecs=opus") == "audio/webm"
    assert uploads.normalize_content_type(" IMAGE/PNG ") == "image/png"
    assert uploads.normalize_content_type(None) == ""


@pytest.mark.parametrize("name", ["../x.jpg", "a/b.png", "abc.jpg", ".hidden.png", "x" * 33 + ".png"])
def test_safe_name_rejects(name):
    with pytest.raises(Exception):
        uploads._safe(name)


def test_new_name_and_key():
    name = uploads.new_name(".PNG")
    assert uploads.NAME_RE.match(name) and name.endswith(".png")
    assert uploads.key(name, "media") == f"{uploads.settings.s3_prefix}media/{name}"


def test_prefix_normalization():
    assert _normalize_prefix("uploads/") == "uploads/"
    assert _normalize_prefix("/uploads") == "uploads/"
    assert _normalize_prefix("a/b") == "a/b/"
    for bad in ("", "/", "uploads/../media"):
        with pytest.raises(RuntimeError):
            _normalize_prefix(bad)
