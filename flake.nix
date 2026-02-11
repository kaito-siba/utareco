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
          systemImageTypes = [ "google_apis_playstore" ];
          abiVersions = [
            "arm64-v8a"
            "x86_64"
          ];
          includeNDK = true;
          includeEmulator = true;
          includeSystemImages = true;
        };

        emulate = pkgs.androidenv.emulateApp {
          name = "emulator-36";
          platformVersion = "36";
          abiVersion = if pkgs.stdenv.hostPlatform.isAarch64 then "arm64-v8a" else "x86_64";
          systemImageType = "google_apis_playstore";

        };
      in
      {
        devShells.default = pkgs.mkShell rec {
          packages = with pkgs; [
            nodejs_25
            androidComposition.androidsdk
            emulate
          ];

          ANDROID_HOME = "${androidComposition.androidsdk}/libexec/android-sdk";
          ANDROID_NDK_ROOT = "${ANDROID_HOME}/ndk-bundle";
          NIX_ANDROID_EMULATOR_FLAGS = "-no-snapshot -wipe-data -gpu swiftshader_indirect -skin 1080x2400";
          QT_QPA_PLATFORM = "xcb";
        };
      }
    );
}
