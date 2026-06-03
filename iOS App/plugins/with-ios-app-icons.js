const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

const iconSources = {
  "App-Icon-1024x1024@1x.png": "Icon-iOS-Default-1024x1024@1x.png",
  "App-Icon-Dark-1024x1024@1x.png": "Icon-iOS-Dark-1024x1024@1x.png",
  "App-Icon-Tinted-1024x1024@1x.png": "Icon-iOS-TintedDark-1024x1024@1x.png",
};

function getAppIconContents() {
  return {
    images: [
      {
        filename: "App-Icon-1024x1024@1x.png",
        idiom: "universal",
        platform: "ios",
        size: "1024x1024",
      },
      {
        appearances: [
          {
            appearance: "luminosity",
            value: "dark",
          },
        ],
        filename: "App-Icon-Dark-1024x1024@1x.png",
        idiom: "universal",
        platform: "ios",
        size: "1024x1024",
      },
      {
        appearances: [
          {
            appearance: "luminosity",
            value: "tinted",
          },
        ],
        filename: "App-Icon-Tinted-1024x1024@1x.png",
        idiom: "universal",
        platform: "ios",
        size: "1024x1024",
      },
    ],
    info: {
      author: "xcode",
      version: 1,
    },
  };
}

function findImagesCatalog(platformProjectRoot) {
  const entries = fs.readdirSync(platformProjectRoot, { withFileTypes: true });
  const appDirectory = entries.find((entry) => {
    if (!entry.isDirectory()) return false;

    return fs.existsSync(
      path.join(platformProjectRoot, entry.name, "Images.xcassets"),
    );
  });

  if (!appDirectory) {
    throw new Error("Unable to find the iOS Images.xcassets directory.");
  }

  return path.join(platformProjectRoot, appDirectory.name, "Images.xcassets");
}

function withIosAppIcons(config) {
  return withDangerousMod(config, [
    "ios",
    (nextConfig) => {
      const projectRoot = nextConfig.modRequest.projectRoot;
      const assetsRoot = path.join(projectRoot, "assets", "app-icons");
      const appIconSet = path.join(
        findImagesCatalog(nextConfig.modRequest.platformProjectRoot),
        "AppIcon.appiconset",
      );

      fs.mkdirSync(appIconSet, { recursive: true });

      for (const [targetName, sourceName] of Object.entries(iconSources)) {
        fs.copyFileSync(
          path.join(assetsRoot, sourceName),
          path.join(appIconSet, targetName),
        );
      }

      fs.writeFileSync(
        path.join(appIconSet, "Contents.json"),
        `${JSON.stringify(getAppIconContents(), null, 2)}\n`,
      );

      return nextConfig;
    },
  ]);
}

module.exports = withIosAppIcons;
