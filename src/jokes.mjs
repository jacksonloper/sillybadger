// Everything the badger can do and say. The names on the left are pictures in
// scenes.mjs, and WHO is replaced by whoever pressed the button. Lines have to fit
// on the screen, which the tests check.

export const FOODS = {
  pizza: ["WHO gave it a pizza. It ate the box too.", "WHO gave it a worm pizza. Yum!", "WHO gave it a sock pizza. It liked it!"],
  spaghetti: ["WHO gave it spaghetti. Nice hat!", "WHO gave it spaghetti. Some went in its mouth."],
  icecream: ["WHO gave it ice cream. Brain freeze!", "WHO gave it mud ice cream. Its favourite!"],
  watermelon: ["WHO gave it a watermelon. Splat!", "WHO gave it a watermelon. Watch out for pips!"],
  burger: ["WHO gave it a burger. It can't see over it!", "WHO gave it a bug burger. Crunchy!"],
};

export const GAMES = {
  drums: ["WHO played drums with it. BOOM! CRASH!", "WHO and the badger are too loud. Hooray!"],
  football: ["WHO played football with it. Goal!", "WHO kicked a ball. It kicked it to the moon."],
  disco: ["WHO danced with it. Wiggle wiggle!", "WHO started a disco. Shake that tail!"],
  trampoline: ["WHO bounced with it. BOING!", "WHO bounced it so high it met a bird."],
  kite: ["WHO flew a kite with it. Hold on tight!", "WHO flew a kite. Or is the kite flying them?"],
};

// Clothes, which it keeps on until it finds some others
export const OUTFITS = {
  party: ["It's a party! Nobody knows why."],
  top: ["It is very fancy now. Bow to it, WHO."],
  crown: ["It is the king now. Sorry, WHO."],
  wizard: ["It's a wizard! It turned WHO into a frog."],
  dinosaur: ["RAWR! Run, WHO, run!"],
  hero: ["Super Badger! It saved WHO from a bee."],
  pirate: ["Arrr! It stole all the snacks from WHO."],
};

export const EVENTS = {
  rocket: ["3, 2, 1... It went to space! Bye, WHO!"],
  bath: ["Bath time! It has a beard now."],
  tea: ["A raccoon came for tea. It ate the spoons."],
  snowman: ["It's snowing! It made a snow badger."],
  ghost: ["BOO! Did it scare you, WHO?"],
  balloons: ["Uh oh. Too many balloons!"],
  skateboard: ["WHOOSH! Look, WHO, no hands!"],
  toot: ["TOOT! It says it was WHO.", "TOOT! It is very proud."],
  twins: ["Two badgers?! Which one is ours?"],
  tiny: ["WHO shrank the badger! Squeak!"],
  painter: ["It painted itself. No, really."],
};

// Once in a blue moon
export const RARE = { gold: ["WOW! A golden badger! Lucky, lucky WHO!"] };

export const SURPRISES = { ...OUTFITS, ...EVENTS, ...RARE };

export const COMPLIMENTS = [
  "WHO called it cute. It blushed.", "WHO tickled its tummy. Hee hee!", "WHO gave it a big hug.",
  "WHO said it smells nice. It doesn't.", "WHO scratched its ears. Ahhh.",
];
export const DREAMS = [
  "Shh, WHO! It's asleep.", "Shh! It's dreaming about pizza.", "It's snoring. ZZZ-honk!", "It's dreaming about WHO!",
];
export const WAKE_UPS = ["WHO woke it up. Grumpy!", "WHO woke it up. It threw a pillow!", "WHO woke it up. Five more minutes!"];
export const TOO_FULL = ["BUUURP! Too full, WHO!", "It's so full it rolled away.", "No more, WHO! Its tummy hurts."];
export const BEDTIMES = ["WHO tucked it in. Night night!", "WHO read it a story. It's asleep!", "WHO sang to it. Zzz..."];
export const TIDIED = ["WHO tidied up. So shiny!", "WHO found the smelly sock. Phew!", "WHO cleaned up. What a hero!"];
