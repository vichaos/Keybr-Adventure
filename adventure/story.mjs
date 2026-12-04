export const chapters = [
  [
    0,
    "The firefly trail",
    "forest",
    "✦",
    "Pip is looking for the path home. Every round you type lights a star to show the way.",
  ],
  [
    3,
    "Moonlit meadow",
    "meadow",
    "☾",
    "Three stars light the meadow. Pip finds a family of sleepy moths following the moon.",
  ],
  [
    7,
    "Crystal creek",
    "creek",
    "◆",
    "Your stars sparkle in the creek. Pip follows their reflections across the stepping stones.",
  ],
  [
    12,
    "Starlight home",
    "home",
    "★",
    "Pip is home! The whole forest glows with your stars. At sunrise, a little owl brings a map of places that could use some light.",
  ],
  [
    17,
    "Dawn garden",
    "dawn",
    "✿",
    "The first stop on the map is a garden. Pip lights the path so the bees can find their flowers.",
  ],
  [
    22,
    "The acorn bridge",
    "grove",
    "❖",
    "A squirrel has built a tiny bridge from acorns. Pip lights each step so the squirrel can carry breakfast across.",
  ],
  [
    27,
    "Fern hollow",
    "grove",
    "❦",
    "Under the ferns, a shy hedgehog is looking for the path to the parade. Pip offers to lead the way.",
  ],
  [
    32,
    "The lantern parade",
    "home",
    "✦",
    "Pip and the hedgehog arrive just in time. Their lanterns light up the path for a crowd of tiny dancers.",
  ],
  [
    38,
    "Glowworm grotto",
    "grotto",
    "●",
    "The dancers share a second map. It leads to a cave where glowworms make constellations on the ceiling.",
  ],
  [
    44,
    "Silver waterfall",
    "creek",
    "◆",
    "Behind a curtain of falling water, Pip finds a dry path up the hill. The glowworms light the way from below.",
  ],
  [
    50,
    "Foxglove hill",
    "dawn",
    "✿",
    "A young fox meets Pip on the hillside. Together they listen to a tune floating up from the trees.",
  ],
  [
    56,
    "The lost lullaby",
    "meadow",
    "♪",
    "The little owl has forgotten the end of its bedtime song. Pip and the fox hum along until the owl remembers.",
  ],
  [
    63,
    "Windmill ridge",
    "summit",
    "✥",
    "The owl shows Pip a windmill that turns when the morning wind comes. Its sails point to a landing above the clouds.",
  ],
  [
    70,
    "The cloud ferry",
    "summit",
    "☁",
    "Pip boards a tiny ferry lifted by soft wings. From here the river looks like a silver ribbon.",
  ],
  [
    77,
    "The kite festival",
    "dawn",
    "◇",
    "On the other side, the wind is perfect for kites. Pip helps a rabbit untangle a blue kite from a branch.",
  ],
  [
    84,
    "Moonbeam library",
    "grotto",
    "☾",
    "The rabbit takes Pip to a library inside an old tree. One book tells the story of a lighthouse that has gone dark.",
  ],
  [
    91,
    "The tide pools",
    "ocean",
    "◌",
    "Pip follows the rocky coast as the tide goes out. Little crabs wave from pools full of moving stars.",
  ],
  [
    98,
    "Starfish shore",
    "ocean",
    "★",
    "A starfish points toward the lighthouse. Pip follows a trail of pale shells along the sand.",
  ],
  [
    106,
    "The lighthouse",
    "ocean",
    "✦",
    "Pip climbs to the top and shares a little light. The lamp shines again, and a boat answers with a blinking signal.",
  ],
  [
    114,
    "The midnight crossing",
    "ocean",
    "☾",
    "Pip rides the boat across the bay. The captain follows the lighthouse beam all the way to the other shore.",
  ],
  [
    122,
    "Aurora valley",
    "aurora",
    "≈",
    "Green lights drift across the sky. Pip stops to watch the colors ripple over the quiet valley.",
  ],
  [
    130,
    "The wishing tree",
    "grove",
    "❦",
    "The friends meet under an old tree and tie their wishes to its branches. Pip wishes for a light in every window.",
  ],
  [
    138,
    "Sky lanterns",
    "summit",
    "✥",
    "At dusk, the friends carry their lanterns to the hilltop. One by one, the lights rise into the sky.",
  ],
  [
    146,
    "The festival of stars",
    "aurora",
    "★",
    "Every friend Pip met is here. The last lantern lights the way home, where there is always room for one more story.",
  ],
].map(([stars, name, scene, icon, story]) => ({
  stars,
  name,
  scene,
  icon,
  story,
}));

export const chapterFriends = [
  ["Pip the firefly", "🪲"],
  ["Sunny the moth", "🦋"],
  ["Pebble the otter", "🦦"],
  ["Willow the owl", "🦉"],
  ["Honey the bee", "🐝"],
  ["Acorn the squirrel", "🐿️"],
  ["Fern the hedgehog", "🦔"],
  ["Flicker the ladybug", "🐞"],
  ["Dot the glowworm", "🐛"],
  ["Brook the frog", "🐸"],
  ["Clover the fox", "🦊"],
  ["Dusk the bat", "🦇"],
  ["Breeze the sparrow", "🐦"],
  ["Mist the dove", "🕊️"],
  ["Button the rabbit", "🐇"],
  ["Maple the mouse", "🐭"],
  ["Tide the crab", "🦀"],
  ["Shelly the turtle", "🐢"],
  ["Harbor the seal", "🦭"],
  ["Ripple the dolphin", "🐬"],
  ["Snow the hare", "🐰"],
  ["Leaf the snail", "🐌"],
  ["Puddle the duck", "🦆"],
  ["Star the bear", "🐻"],
].map(([name, icon]) => ({ name, icon }));

export function chapterIndexFor(stars) {
  return chapters.findLastIndex((chapter) => chapter.stars <= stars);
}

export function eggsEarned(stars) {
  const chapter = chapterIndexFor(stars);
  return stars > chapters.at(-1).stars ? chapters.length : chapter;
}

export function trailStartFor(index) {
  return Math.min(Math.max(0, index - 1), chapters.length - 4);
}

const sentences = [
  "the cat sits near a tree",
  "a bear can hear the rain",
  "an otter rests near the shore",
  "the little moth rests on a leaf",
  "a snail sits in the shade",
  "a rabbit hops past the lantern",
  "pip can see a star",
  "the wind carries a bright kite",
  "we saw a zebra near the river",
  "the brave cub waves to the fox",
  "a jay jumps over a fallen log",
  "a small dog curls up in a box",
  "the quiet queen feeds the ducks",
  "the quick fox jumps over the pond",
  "a star shines in the dark",
  "we zip up our coats at dawn",
  "the happy owl shares a story",
  "the frog plays a soft drum",
  "the moon lights the sail",
  "a whale swims under the boat",
  "the hedge keeps the garden warm",
  "a green beetle hides under a leaf",
  "the little van brings books",
  "we put shells in a blue bowl",
  "a gentle breeze lifts the kite",
];

export function practiceSentences(letters, focus) {
  const target = focus == null ? null : String.fromCodePoint(focus);
  return sentences.filter(
    (sentence) =>
      (target == null || sentence.includes(target)) &&
      [...sentence].every(
        (letter) => letter === " " || letters.includes(letter),
      ),
  );
}
