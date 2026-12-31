// Everything the badger can do and say. The names on the left are pictures in
// scenes.mjs. Lines have to fit on the screen, which the tests check. No players' names:
// everybody sees these, and anybody could play.

export const FOODS = {
  pizza: ["Pizza! It ate the box too.", "A worm pizza. Yum!", "A sock pizza. It liked it!"],
  spaghetti: ["Spaghetti! Nice hat.", "Spaghetti! Some even went in its mouth."],
  icecream: ["Ice cream! Brain freeze!", "Mud ice cream. Its favourite!"],
  watermelon: ["Watermelon! Splat!", "Watermelon! Watch out for pips!"],
  burger: ["A giant burger! It can't see over it.", "A bug burger. Crunchy!"],
};

export const GAMES = {
  drums: ["BOOM! CRASH! It loves the drums.", "Too loud! Play it again!"],
  football: ["It scored a goal!", "It kicked the ball to the moon."],
  disco: ["Disco time! Wiggle wiggle!", "Shake that tail!"],
  trampoline: ["BOING! BOING! BOING!", "It bounced so high it met a bird."],
  kite: ["Hold on tight!", "Is it flying the kite, or is the kite flying it?"],
};

// Clothes, which it keeps on until it finds some others
export const OUTFITS = {
  party: ["It's a party! Nobody knows why."],
  top: ["It is very fancy now. Please bow."],
  crown: ["It is the king now. Bring snacks!"],
  wizard: ["It's a wizard! It turned a sock into a frog."],
  dinosaur: ["RAWR! Run!"],
  hero: ["Super Badger! It saved a bee."],
  pirate: ["Arrr! It stole all the snacks."],
};

export const EVENTS = {
  rocket: ["3, 2, 1... It went to space!"],
  bath: ["Bath time! It has a beard now."],
  tea: ["A raccoon came for tea. It ate the spoons."],
  snowman: ["It's snowing! It made a snow badger."],
  ghost: ["BOO! Did it scare you?"],
  balloons: ["Uh oh. Too many balloons!"],
  skateboard: ["WHOOSH! Look, no hands!"],
  toot: ["TOOT! It says it was you.", "TOOT! It is very proud."],
  twins: ["Two badgers?! Which one is ours?"],
  tiny: ["Uh oh, it shrank! Squeak!"],
  painter: ["It painted itself. No, really."],
};

// Once in a blue moon
export const RARE = { gold: ["WOW! A golden badger! So lucky!"] };

export const SURPRISES = { ...OUTFITS, ...EVENTS, ...RARE };

export const COMPLIMENTS = [
  "You called it cute. It blushed.", "Tummy tickles! Hee hee!", "Big hug!",
  "You said it smells nice. It doesn't.", "Ear scratches. Ahhh.",
];
export const DREAMS = [
  "Shh! It's asleep.", "Shh! It's dreaming about pizza.", "It's snoring. ZZZ-honk!", "It's dreaming about you!",
];
export const WAKE_UPS = ["You woke it up. Grumpy!", "You woke it up. It threw a pillow!", "Five more minutes, please!"];
export const TOO_FULL = ["BUUURP! Too full!", "It's so full it rolled away.", "No more! Its tummy hurts."];
export const TOO_SLEEPY = ["Too sleepy to play. It fell over!"];
export const BEDTIMES = ["All tucked in. Night night!", "One bedtime story, and it's asleep!", "You sang to it. Zzz..."];
export const NOT_SLEEPY = ["Bedtime? It said NO!"];
export const TIDIED = ["All tidy. So shiny!", "You found the smelly sock. Phew!", "All clean. What a hero!"];
export const MOVED_IN = ["A badger moved in! It's yours to look after."];
export const MOVED_OUT = ["It went to live with a raccoon! Press a button to say sorry."];
export const CAME_BACK = ["You said sorry. It came back, with the raccoon's TV!"];
