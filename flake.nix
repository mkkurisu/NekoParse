{
  description = "NekoParse offline WhatsApp chat archive viewer development shell";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [ "x86_64-linux" "aarch64-linux" ];
      forAllSystems = nixpkgs.lib.genAttrs supportedSystems;
    in
    {
      devShells = forAllSystems (system:
        let
          pkgs = import nixpkgs { inherit system; };
          gstPlugins = with pkgs.gst_all_1; [
            gstreamer
            gst-plugins-base
            gst-plugins-good
            gst-plugins-bad
            gst-libav
          ];
        in
        {
          default = pkgs.mkShell {
            buildInputs = [
              pkgs.go
              pkgs.nodejs_22
              pkgs.pnpm
              pkgs.pkg-config
              pkgs.gtk3
              pkgs.webkitgtk_4_1
              pkgs.ffmpeg
              pkgs.xdg-utils
              pkgs.wails
            ] ++ gstPlugins;

            shellHook = ''
              export GST_PLUGIN_SYSTEM_PATH_1_0="${pkgs.lib.makeSearchPathOutput "lib" "lib/gstreamer-1.0" gstPlugins}"
              export WEBKIT_DISABLE_DMABUF_RENDERER="''${WEBKIT_DISABLE_DMABUF_RENDERER:-1}"
              echo "NekoParse devShell ready (Go $(go version | cut -d' ' -f3), Wails $(wails version 2>/dev/null | head -n1 || echo 'ready'))"
              echo "Build: cd desktop && wails build -tags webkit2_41 -clean"
            '';
          };
        });
    };
}
