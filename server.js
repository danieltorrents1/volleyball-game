// London Simulator. Start it with: node server.js [--port 3000] [--open]
//
// This file is in old-fashioned JavaScript on purpose, so that even a very old Node can read it and say what is
// wrong. The game itself starts in server/main.js.
var version = process.versions.node;

if (parseInt(version, 10) < 18) {
  console.error('\n  London Simulator needs Node.js 18 or newer, and this computer has version ' + version + '.');
  console.error('  Get the latest from https://nodejs.org (it is free), then start the game again.\n');
  process.exitCode = 1;
} else {
  // Hidden in a string because Node 8 cannot even read a file that has import() in it.
  new Function('return import("./server/main.js")')()
    .then(function (main) {
      return main.main(process.argv.slice(2));
    })
    .catch(function (error) {
      // It never got going. Let Node report it: that shows the file and the line.
      process.removeAllListeners('uncaughtException');
      setTimeout(function () {
        throw error;
      });
    });
}
