const { withAppBuildGradle } = require('expo/config-plugins');

// RN codegen object filenames can exceed Windows/Ninja's path limit. Let CMake
// hash long object paths without moving the checkout or changing system policy.
// https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html
module.exports = function withShortCmakePaths(config) {
  return withAppBuildGradle(config, config => {
    if (config.modResults.language !== 'groovy') throw new Error('Expected Expo Groovy app build script');
    const marker = '// Briefly: bounded CMake object paths';
    if (!config.modResults.contents.includes(marker)) {
      config.modResults.contents += `\n${marker}\nandroid {\n    defaultConfig {\n        externalNativeBuild {\n            cmake {\n                arguments "-DCMAKE_OBJECT_PATH_MAX=240"\n            }\n        }\n    }\n}\n`;
    }
    return config;
  });
};
