{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    {
      nixpkgs,
      flake-utils,
      ...
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs {
          inherit system;
          config = {
            allowUnfree = true;
            android_sdk.accept_license = true;
          };
        };

        # https://nixos.org/manual/nixpkgs/unstable/#deploying-an-android-sdk-installation-with-plugins
        androidComposition = pkgs.androidenv.composeAndroidPackages {
          platformVersions = [
            "36"
          ];
          buildToolsVersions = [
            "36.0.0"
            "35.0.0"
          ];
          systemImageTypes = [ "google_apis_playstore" ];
          abiVersions = [
            "arm64-v8a"
            "x86_64"
          ];
          includeNDK = true;
          ndkVersions = [
            "27.1.12297006"
          ];
          includeEmulator = true;
          includeSystemImages = true;
          includeCmake = true;
          cmakeVersions = [
            "3.22.1"
          ];
        };

        emulate = pkgs.androidenv.emulateApp {
          name = "emulator-36";
          platformVersion = "36";
          abiVersion = if pkgs.stdenv.hostPlatform.isAarch64 then "arm64-v8a" else "x86_64";
          systemImageType = "google_apis_playstore";

        };
        emulatorTask = pkgs.writeShellScriptBin "run-emulator" ''
          set -e

          echo "Starting emulator..."

          # バックグラウンドで起動
          run-test-emulator &

          EMU_PID=$!

          echo "Waiting for device..."
          adb wait-for-device

          echo "Waiting for boot completion..."
          until adb shell getprop sys.boot_completed | grep -m 1 "1"; do
            sleep 1
          done

          echo "Configuring display..."
          adb shell wm density 420

          echo "Done."
          wait $EMU_PID
        '';
      in
      {
        devShells.default = pkgs.mkShell rec {
          packages = with pkgs; [
            nodejs_25
            zulu
            androidComposition.androidsdk
            emulate
            emulatorTask
          ];

          ANDROID_HOME = "${androidComposition.androidsdk}/libexec/android-sdk";
          ANDROID_NDK_ROOT = "${ANDROID_HOME}/ndk-bundle";
          NIX_ANDROID_EMULATOR_FLAGS = "-no-snapshot -wipe-data -gpu auto -skin 1080x1920";
          QT_QPA_PLATFORM = "xcb";
        };
      }
    );
}
