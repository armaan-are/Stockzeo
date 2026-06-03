import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const appRoot = fileURLToPath(new URL('..', import.meta.url));
const fixes = [
  {
    file: join(appRoot, 'node_modules/expo-constants/ios/EXConstants.podspec'),
    replacements: [
      [
        ':script => "bash -l -c \\"#{env_vars}$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh\\""',
        ':script => "\\"#{env_vars}$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh\\""',
      ],
    ],
  },
  {
    file: join(appRoot, 'node_modules/expo-constants/scripts/get-app-config-ios.sh'),
    replacements: [
      ['PROJECT_DIR_BASENAME=$(basename $PROJECT_DIR)', 'PROJECT_DIR_BASENAME=$(basename "$PROJECT_DIR")'],
    ],
  },
  {
    file: join(appRoot, 'ios/Pods/Local Podspecs/EXConstants.podspec.json'),
    replacements: [
      [
        '"script": "bash -l -c \\"$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh\\""',
        '"script": "\\"$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh\\""',
      ],
    ],
  },
  {
    file: join(appRoot, 'ios/Pods/Pods.xcodeproj/project.pbxproj'),
    replacements: [
      [
        'shellScript = "bash -l -c \\"$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh\\"";',
        'shellScript = "\\"$PODS_TARGET_SRCROOT/../scripts/get-app-config-ios.sh\\"";',
      ],
    ],
  },
  {
    file: join(appRoot, 'ios/Stockzeo.xcodeproj/project.pbxproj'),
    replacements: [
      [
        '`\\"$NODE_BINARY\\" --print \\"require(\'path\').dirname(require.resolve(\'react-native/package.json\')) + \'/scripts/react-native-xcode.sh\'\\"`\\n\\n',
        'REACT_NATIVE_XCODE_SCRIPT=$(\\"$NODE_BINARY\\" --print \\"require(\'path\').dirname(require.resolve(\'react-native/package.json\')) + \'/scripts/react-native-xcode.sh\'\\")\\n\\"$REACT_NATIVE_XCODE_SCRIPT\\"\\n\\n',
      ],
    ],
  },
];

let changed = 0;

for (const fix of fixes) {
  if (!existsSync(fix.file)) {
    continue;
  }

  let content = readFileSync(fix.file, 'utf8');
  const original = content;

  for (const [before, after] of fix.replacements) {
    content = content.split(before).join(after);
  }

  if (content !== original) {
    writeFileSync(fix.file, content);
    changed += 1;
  }
}

console.log(`iOS path patch complete (${changed} file${changed === 1 ? '' : 's'} updated).`);
