#!/bin/sh
# Install weylc, the Weyl compiler, from the latest GitHub release.
#
#   curl -fsSL https://www.weyl-lang.org/install.sh | sh
#
# Environment:
#   WEYL_VERSION   version to install, e.g. 0.1.0 (default: latest release)
#   WEYL_HOME      install prefix (default: ~/.weyl); weylc goes to $WEYL_HOME/bin,
#                  the examples and the Lean project beside it
#   WEYL_NO_MODIFY_PATH=1   do not add $WEYL_HOME/bin to the shell profile
set -eu

REPO="weyl-lang/weyl"
WEYL_HOME="${WEYL_HOME:-$HOME/.weyl}"

say() { printf 'weyl-install: %s\n' "$1"; }
die() { printf 'weyl-install: error: %s\n' "$1" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "need '$1' (command not found)"; }

download() {
  if command -v curl >/dev/null 2>&1; then
    curl --proto '=https' --tlsv1.2 -fsSL "$1" -o "$2"
  elif command -v wget >/dev/null 2>&1; then
    wget --https-only -q "$1" -O "$2"
  else
    die "need 'curl' or 'wget'"
  fi
}

need uname
need tar
need mkdir

os=$(uname -s)
arch=$(uname -m)
case "$arch" in
  x86_64 | amd64) arch=x86_64 ;;
  arm64 | aarch64) arch=aarch64 ;;
  *) die "no prebuilt weylc for CPU '$arch'; build from source: https://www.weyl-lang.org/download" ;;
esac
case "$os" in
  Linux) target="$arch-unknown-linux-musl" ;;
  Darwin)
    # A shell running under Rosetta reports x86_64 on Apple silicon.
    if [ "$arch" = x86_64 ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = 1 ]; then
      arch=aarch64
    fi
    target="$arch-apple-darwin" ;;
  MINGW* | MSYS* | CYGWIN*)
    die "on Windows, run in PowerShell: irm https://www.weyl-lang.org/install.ps1 | iex" ;;
  *) die "no prebuilt weylc for '$os'; build from source: https://www.weyl-lang.org/download" ;;
esac

if [ -n "${WEYL_VERSION:-}" ]; then
  version="${WEYL_VERSION#v}"
else
  tmp_tag=$(mktemp)
  download "https://api.github.com/repos/$REPO/releases/latest" "$tmp_tag" \
    || die "could not query the latest release"
  version=$(sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p' "$tmp_tag" | head -n 1)
  rm -f "$tmp_tag"
  [ -n "$version" ] || die "could not determine the latest release"
fi

name="weylc-$version-$target"
base="https://github.com/$REPO/releases/download/v$version"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

say "downloading weylc $version for $target"
download "$base/$name.tar.gz" "$tmp/$name.tar.gz" || die "download failed: $base/$name.tar.gz"
download "$base/$name.tar.gz.sha256" "$tmp/$name.tar.gz.sha256" || die "checksum download failed"

expected=$(cut -d ' ' -f 1 < "$tmp/$name.tar.gz.sha256")
if command -v sha256sum >/dev/null 2>&1; then
  actual=$(sha256sum "$tmp/$name.tar.gz" | cut -d ' ' -f 1)
elif command -v shasum >/dev/null 2>&1; then
  actual=$(shasum -a 256 "$tmp/$name.tar.gz" | cut -d ' ' -f 1)
else
  die "need 'sha256sum' or 'shasum' to verify the download"
fi
[ "$expected" = "$actual" ] || die "checksum mismatch for $name.tar.gz"

tar -xzf "$tmp/$name.tar.gz" -C "$tmp"
mkdir -p "$WEYL_HOME"
# Replace the previous install, but keep a built Lean project (Mathlib is large).
for item in bin examples LICENSE README.md; do
  rm -rf "${WEYL_HOME:?}/$item"
  cp -R "$tmp/$name/$item" "$WEYL_HOME/"
done
mkdir -p "$WEYL_HOME/lean"
cp -R "$tmp/$name/lean/." "$WEYL_HOME/lean/"
chmod +x "$WEYL_HOME/bin/weylc"

say "installed $("$WEYL_HOME/bin/weylc" --version 2>/dev/null || echo weylc) to $WEYL_HOME/bin"

bin_dir="$WEYL_HOME/bin"
case ":$PATH:" in
  *":$bin_dir:"*) on_path=1 ;;
  *) on_path=0 ;;
esac

if [ "$on_path" = 0 ] && [ "${WEYL_NO_MODIFY_PATH:-0}" != 1 ]; then
  line="export PATH=\"$bin_dir:\$PATH\""
  case "${SHELL:-}" in
    */fish) profile="$HOME/.config/fish/conf.d/weyl.fish"; line="fish_add_path \"$bin_dir\""
            mkdir -p "$HOME/.config/fish/conf.d" ;;
    */zsh) profile="${ZDOTDIR:-$HOME}/.zshrc" ;;
    */bash) profile="$HOME/.bashrc"; [ "$os" = Darwin ] && profile="$HOME/.bash_profile" ;;
    *) profile="$HOME/.profile" ;;
  esac
  if ! grep -qsF "$line" "$profile"; then
    printf '\n# Weyl\n%s\n' "$line" >> "$profile"
    say "added $bin_dir to PATH in $profile"
  fi
  say "open a new shell, or run:  export PATH=\"$bin_dir:\$PATH\""
fi

cat <<EOF

Try it:
  weylc check $WEYL_HOME/examples/toric_boundary.weyl
  weylc run   $WEYL_HOME/examples/hubbard_dimer_sw.weyl

Lean backend (optional, for 'weylc theorem'): install elan, then
  cd $WEYL_HOME/lean && lake exe cache get && lake build
EOF
