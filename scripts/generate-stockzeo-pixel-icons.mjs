import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const outputDirectory = join(process.cwd(), "public", "icons", "stockzeo-pixel");
const transparent = [0, 0, 0, 0];
const themes = {
  slate: { f: [132, 145, 168, 112], o: [132, 145, 168, 255] },
  mint: { f: [117, 201, 170, 210], o: [55, 143, 116, 255] },
  green: { f: [117, 201, 170, 205], o: [55, 143, 116, 255] },
  blue: { f: [111, 169, 194, 205], o: [71, 119, 148, 255] },
  sand: { f: [192, 167, 121, 210], o: [137, 105, 47, 255] },
  rose: { f: [187, 137, 145, 190], o: [146, 76, 91, 255] },
};

const icons = {
  home: [
    "................",
    "..oooo..oooo....",
    "..offo..offo....",
    "..offo..offo....",
    "..oooo..oooo....",
    "................",
    "..oooo..oooo....",
    "..offo..offo....",
    "..offo..offo....",
    "..oooo..oooo....",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  trade: [
    "...........o....",
    "..........oo....",
    ".......o.o.o....",
    "......o.o..o....",
    "...o.o.....o....",
    "..o.o......o....",
    "..o....o...o....",
    "..o....o...o....",
    "..o.o..o...o....",
    "..o.o..o...o....",
    ".oooooooooooo...",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  challenges: [
    "................",
    "....oooooooo....",
    "..ooofffffooo...",
    "..o.ffffffo.o...",
    "..o.ffffffo.o...",
    "..ooofffffooo...",
    "....offffo......",
    ".....offo.......",
    "......oo........",
    ".....oooo.......",
    "....oooooo......",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  friends: [
    "................",
    "....oooo........",
    "...offffo..ooo..",
    "...offffo.of.fo.",
    "....oooo..offfo.",
    "...........ooo..",
    "..ooooooo.......",
    ".offfffffo.oooo.",
    ".offfffffooffffo",
    ".oooooooo.oooooo",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  account: [
    "................",
    "....oooooooo....",
    "...offfffffo....",
    "..ooooooooooo...",
    "..offfffffffo...",
    "..offfffoooo....",
    "..offfffo.fo....",
    "..offfffoooo....",
    "..offfffffffo...",
    "..ooooooooooo...",
    "...........o.o..",
    "............oo..",
    "............o.o.",
    "................",
    "................",
    "................",
  ],
  settings: [
    "................",
    "....o...........",
    "..ooooo..oooo...",
    "....o...........",
    "................",
    ".........o......",
    "..oooo.ooooo....",
    ".........o......",
    "................",
    "......o.........",
    "..ooo.ooooooo...",
    "......o.........",
    "................",
    "................",
    "................",
    "................",
  ],
  admin: [
    ".......oo.......",
    ".....oooooo.....",
    "....offfffo.....",
    "....offfffo.....",
    "....offfffo.....",
    "....offfffo.....",
    ".....offo.......",
    "......oo........",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  addCash: [
    "............o...",
    "......oooo..o...",
    "....ooofffoo.ooo",
    "...offfffffo.o..",
    "..offfooffffo...",
    "..offo.oooffo...",
    "..offfo.offfo...",
    "...offffffffo...",
    "....ooofffoo....",
    "......oooo......",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  swap: [
    "................",
    "..........o.....",
    ".........ooo....",
    "..ooooooooooo...",
    ".........ooo....",
    "..........o.....",
    "................",
    "....o...........",
    "...ooo..........",
    "..ooooooooooo...",
    "...ooo..........",
    "....o...........",
    "................",
    "................",
    "................",
    "................",
  ],
  withdraw: [
    "................",
    "...oooooooo.....",
    "..offfffffo.....",
    "..oooooooooo....",
    "..offfffffoo.o..",
    "..offfff.ooooo..",
    "..offfffffoo.o..",
    "..offfffffo.....",
    "..ooooooooo.....",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  history: [
    "................",
    "....oooooo......",
    "...offfffoo.....",
    "..off.o.fffo....",
    "..off.o.fffo....",
    "..off.oooffo....",
    "..offfff.oo.....",
    "...offfffoo.o...",
    "....oooooo.oo...",
    "............o...",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  balance: [
    "................",
    "....oooooo......",
    "...offfffoo.....",
    "..offooffffo....",
    "..offo.ffffo....",
    "..offfoofffo....",
    "..offffooffo....",
    "...offfffoo.....",
    "....oooooo......",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  watchlist: [
    "................",
    ".......o........",
    "......ooo.......",
    "..oooofffoooo...",
    "...offfffffo....",
    "....offffo......",
    "....offffo......",
    "...offooffo.....",
    "...oo....oo.....",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  gain: [
    "................",
    "..........oooo..",
    ".............o..",
    "..........oo.o..",
    ".........o......",
    "......ooo.......",
    ".....o..........",
    "..ooo...........",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  loss: [
    "................",
    "..ooo...........",
    ".....o..........",
    "......ooo.......",
    ".........o......",
    "..........oo.o..",
    ".............o..",
    "..........oooo..",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
};

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  return Buffer.concat([length, name, data, checksum]);
}

function pngFor(rows, palette) {
  if (rows.length !== 16 || rows.some((row) => row.length !== 16)) {
    throw new Error("Every pixel icon must use a 16 by 16 grid.");
  }
  const data = [];
  for (const row of rows) {
    data.push(0);
    for (const pixel of row) {
      data.push(...(pixel === "." ? transparent : palette[pixel]));
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(16, 0);
  header.writeUInt32BE(16, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from(data))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outputIcons = [
  ["sidebar-home.png", "home", "slate"],
  ["sidebar-home-selected.png", "home", "mint"],
  ["sidebar-trade.png", "trade", "slate"],
  ["sidebar-trade-selected.png", "trade", "mint"],
  ["sidebar-challenges.png", "challenges", "slate"],
  ["sidebar-challenges-selected.png", "challenges", "mint"],
  ["sidebar-friends.png", "friends", "slate"],
  ["sidebar-friends-selected.png", "friends", "mint"],
  ["sidebar-account.png", "account", "slate"],
  ["sidebar-account-selected.png", "account", "mint"],
  ["sidebar-settings.png", "settings", "slate"],
  ["sidebar-settings-selected.png", "settings", "mint"],
  ["sidebar-admin.png", "admin", "slate"],
  ["sidebar-admin-selected.png", "admin", "mint"],
  ["action-add-cash.png", "addCash", "green"],
  ["action-trade.png", "swap", "blue"],
  ["action-withdraw.png", "withdraw", "sand"],
  ["action-history.png", "history", "rose"],
  ["context-balance.png", "balance", "slate"],
  ["context-watchlist.png", "watchlist", "slate"],
  ["context-gain.png", "gain", "green"],
  ["context-loss.png", "loss", "rose"],
];

await mkdir(outputDirectory, { recursive: true });
await Promise.all(
  outputIcons.map(([fileName, drawing, theme]) =>
    writeFile(join(outputDirectory, fileName), pngFor(icons[drawing], themes[theme]))
  )
);
