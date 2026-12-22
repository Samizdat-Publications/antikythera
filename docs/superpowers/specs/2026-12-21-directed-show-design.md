# The directed show: design

21 December 2026. Status: waiting for Stewart's approval. Nothing here is built.

## 1. What this is and why

The exhibit at antikytheraexhibit.com may be sent to students and to people who know the subject. Its main draw is the
walkthrough: fourteen steps, about thirteen minutes of narration, one still camera angle per step, and nothing moves on
until the visitor finds "next". Most people will not get to the good parts.

The show replaces that as the front door. One button starts about four and a half minutes of live 3D in which the camera, the
machine and a short narration are timed together. At four moments it hands the machine to the visitor. If they do
nothing, it carries on by itself. At the end the machine is theirs, and the long walkthrough is there for anyone who
wants more.

**Goals**

1. One click reaches the end. No other input is ever needed.
2. Something on the stage changes at least every five seconds, and every change shows what the voice is saying.
3. A visitor who does join in turns the crank, catches Mars, picks a wheel and finds an eclipse.
4. A fourteen-year-old follows it; an expert finds nothing to correct.
5. It runs in 3:50 to 4:40 with no one touching it, on a desktop, a phone held upright, and a school laptop.

**Not part of this work:** the wood, the lighting and the inscriptions' legibility; the data column; a glossary; new
landing page films. They are separate stages. The machine itself is already corrected
(`docs/ACCURACY-2026-12-21.md`).

**It fails if:** it feels like slides; it waits for a click; it makes a sound nobody asked for; it cannot be paused or
left at any moment; the camera moves for show; a line claims more than the papers do; it takes over the page's scroll.

## 2. Constraints

* Every fact comes from the sources the exhibit already cites. Reconstruction is called reconstruction.
* Live 3D in the page, not video, so a later correction to the machine reaches the show without refilming.
* The first visit stays about as heavy as now: the 14 MB model, then the 3 MB fragment scan, which is fetched as soon as
  the model is in. The new narration is fetched one chapter ahead.
* Browsers block sound until a click. The start button is that click.
* The design direction in `.impeccable.md` holds: a dark gallery, the machine as the hero, no glass, no neon. The show
  runs in both versions of the exhibit (vitrine and manuscript) and is judged in the vitrine.
* The voice is the one the exhibit has now ("David - Documentary", ElevenLabs), at the pace it already speaks: about
  119 words a minute.
* No em dashes in anything a visitor reads.

## 3. Approaches

| Approach | For | Against |
|---|---|---|
| Auto-advance the fourteen steps | A day's work | Still thirteen minutes, still one still camera angle a step |
| **A directed show, live in the page** | Short, moving, interactive, and always the current model | The most work; it has to be timed and tested on weak machines |
| A film made in advance | The smoothest picture on any device | Nothing to touch, and every correction means filming it again |

**Picked by Stewart: the directed show.** It is also the recommendation. The complaint was that people sit through talk
or have to know to press next: only the first and third approaches remove "next", and only the second does it while
putting the crank in the visitor's hand. The third would have been out of date twice in the past two months.

## 4. The show

Times assume nobody touches anything, at 119 words a minute; section 7 has them added up. "Year" is years since the 12
May 205 BC setting. It runs forward from chapter 3 to chapter 7. Chapter 8 winds it back a few months, in plain sight, as
the wheels fly home, so that the visitor has two whole turns of the crank to make before the eclipse.

### 1. The lump

**See.** Black. One light comes up on Fragment A, close, alone and turning slowly. Year 0, still.

> In 1901, divers on an ancient shipwreck off the Greek island of Antikythera brought up a lump of corroded bronze. The
> next year, in a museum in Athens, someone looked closely and saw a gearwheel.

### 2. What was inside

**See.** The crust turns to glass and the wheels in it show, turning. On "thirty", the crust goes and the few found in the
other fragments join them. On "sixty-nine", the other thirty-nine fly in along their axles, the plates drop on and the
case closes.

> X-rays found it packed with gears, more than two thousand years old. Nothing else like it survives from the ancient
> world. Thirty are left. In 2021 Tony Freeth's team at University College London worked out how sixty-nine could have
> fitted together.

### 3. Your turn

**See.** The closed box in gallery light, from the corner that shows both the crank and the dial. Year 0 to 1.

> It was worked by hand, from the side. Go on, turn it.

**Hand-over: the crank.** Drag it round, hold the on-screen "turn" button, or hold the space bar. The dial answers at
once. After one full turn, or eight seconds without a touch, the show takes over and winds smoothly to year 1.

> One turn is about eleven weeks. Four and two-thirds make a year, and everything on the front moves with it.

### 4. The face

**See.** The camera glides down onto the dial. Each thing lights as it is named. Year 1 to 1.25, slow enough to follow the
Moon three times round.

> In the middle, the Earth. The silver hand is the Moon, and the little ball in its window shows the Moon's phase. The
> golden ray is the Sun. Each coloured stone is a planet, moving through the zodiac.

*Small print:* The planets' rings are the 2021 team's reconstruction. The periods of Venus and Saturn are read on the
bronze.

### 5. Mars turns back

**See.** Everything dims except the red stone. Year 1.25 to 1.62 at one even speed, about five days a second. The stone
slows, stops at 1.396, and backs up 16 degrees before it stops again at 1.593. It draws a line as it goes, and the line
steps outward a little when the stone turns, so the way back lies beside the way there and the loop can be seen whole.

> Watch the red one. That is Mars. Tap when it stops.

**Hand-over: the catch.** Tap anywhere, or press the space bar. The machine does not wait; Mars keeps moving. The answer
comes at once: within a week of the true stop the stone rings with gold light and the caption says "right on it";
otherwise it says how many days early or late. The catch closes at year 1.43, twelve days after the stop, when the voice
goes on. No tap, no message.

> There. Now it is going backwards. In the sky it seems to do just this: whenever the Earth overtakes Mars, it backs up
> across the stars for a couple of months. The writing on the machine lists such turning points.

### 6. Open it

**See.** The camera swings to the corner, the case parts, the plates lift and the wheels fly apart along their axles. The
crank then rocks a quarter turn forward and back, as a hand would do it, so that the wheels keep moving but the date stays
about year 1.62, however long the visitor stays.

> How does a box of bronze know all that? Sixty-nine wheels and one crank. Touch any wheel.

**Hand-over: the wheels.** A touched wheel lights with everything that drives it, and a label gives its teeth and its job
("64 teeth, part of the Moon's train"). As many as they like, until six seconds after the last touch. With no touch, the
show picks the 127-tooth wheel itself. Either way it ends on that wheel:

> Every tooth counts. This wheel has a hundred and twenty-seven, and that keeps the Moon on time: two hundred and
> fifty-four trips round the sky in nineteen years.

### 7. The pin and the slot

**See.** All but the Moon's train fades away. Very close on the two fifty-tooth wheels, the pin catching the light as it
slides. Beside them a single line draws the Moon's speed, rising and falling. Year 1.62 to 1.695, one full cycle.

> This is the cleverest part. The real Moon hurries, then lags. So two wheels sit face to face, their centres about a
> millimetre apart, and a pin on one drives a slot in the other. Where the pin rides close in, the wheel speeds up.
> Further out, it slows.

### 8. The eclipse

**See.** The wheels turn backwards as they fly home, and the date runs back to year 1.08, just past the fourteenth cell and
its mark. The camera comes round to the lower back dial. No cell between there and the twentieth has a mark.

> On the back, a spiral of two hundred and twenty-three months. Some carry a mark: an eclipse is due. Wind it to the
> next one.

**Hand-over: the wind.** The crank is out of sight from here, so it is the "turn" button, the space bar, or a drag round
the dial itself. It is about two turns: the pointer sweeps six cells, 37 degrees. Six seconds without a touch and the show
winds it, in five. It stops by itself at year 1.538. The mark lights, the room goes copper and a Moon beside the dial
turns red.

> Sigma, for the Moon. The sixth hour of the night. And NASA's tables agree: the twenty-fifth of November, 204 BC, a total
> eclipse, high over Greece around midnight. Of the dial's thirty-eight Moon marks, twenty-seven fall when the Earth's
> shadow truly touched the Moon.

*Small print:* This mark survives on the bronze; most of the others are Freeth's 2014 reconstruction. The 205 BC start was
chosen to fit marks like it. Ten more fall on faint, penumbral eclipses and one on none (NASA's Five Millennium Canon,
one 223-month cycle).

### 9. The real sky

**See.** The camera comes back round the case to the front dial, and the dial dissolves into the sky it stands for: the
Earth in the middle, each planet looping, green ticks on the rim for where the real ones were. It winds from year 1.54 to
year 10 and slows as Mars drifts away from its tick. The gap is drawn and measured: 54 degrees.

> The machine was not perfect. The green marks are the real sky. The Moon keeps close, but within ten years Mars can be
> nearly two signs of the zodiac out. The numbers were superb. The theory of the day could not do better.

### 10. Yours

**See.** The closed machine in gallery light. The crank slows and stops, facing the visitor.

> Somebody worked all this out and cut it in bronze. Then the sea kept it for two thousand years. Now it is yours.

**End card,** three choices: **Turn it yourself** (closes the show, everything unlocked), **Go deeper** (the fourteen
steps, listed by name), **Share**.

## 5. How it behaves

* **Starting.** The invitation has one filled button, "Start the show", with "four and a half minutes, with sound" beneath it and
  "or explore on your own" as a link, as now. `/?show=1` opens on that same button; `/?show=mars` and the like start at a
  chapter. The landing page's main button links to `/?show=1`.
* **The picture fills the window.** The data column and the top bar step aside and come back at the end.
* **Captions** are always on, two lines at most, low and clear of the machine. The small print sits under them in a quieter
  size and stays up long enough to read. On an upright phone the machine has the top two-thirds.
* **Controls**: pause, sound, a bar of ten named chapters, and close. They fade after three seconds without movement and
  return on any movement, touch or key. Keys: space pauses, except during a hand-over, when it is the hand-over's own
  action; left and right change chapter; Escape closes.
* **The clock.** The narration leads: what happens on stage is tied to words, not to seconds. With the sound off, the same
  timings run silently. During a hand-over the voice waits; in chapter 5 the machine goes on moving meanwhile.
* **Sound.** The start button says "with sound", and that means the voice and two sounds the exhibit already has: the soft
  tick of the wheels while the visitor is winding, and the chime at the eclipse. No music. One button silences all of it.
  The exhibit's own eclipse trigger is off during the show, which rings its own.
* **Every chapter states its whole scene**: camera, light, what is visible, what is lit, the date. Jumping to a chapter
  gives exactly the picture that playing up to it gives. (The present walkthrough lets settings leak from one step into
  the next; Fragment A stays on into step 8.)
* **If the visitor drags the view** outside a hand-over, the show lets them look, and two seconds after they let go it
  eases back to its own camera. The voice carries on.
* **Reduced motion.** Cuts and fades replace camera flights and flying wheels. The machine still turns.
* **Leaving and returning.** Switching tabs pauses. Closing puts the exhibit back as it was found.
* **The fourteen steps** stay, as "Go deeper", with their own narration. They get the whole-scene rule too.

## 6. Decided, and left to the builder

**Decided with Stewart:** a directed show; live 3D; one button; hand-overs that carry on by themselves.

**My calls, for Stewart to change:** the script; the four hand-overs; ten chapters; the same voice; "Start the show" as
the button; captions always on; the show offered on every visit that is not a shared link, as the walkthrough is now;
the tick and the chime but no music; the crank rocking while the wheels are open; the winding back before the eclipse;
counting only the twenty-seven true shadow eclipses out loud and leaving the ten faint ones to the small print.

**Left to the builder:** the camera paths; the easing; the exact moment each thing lights; the look of the chapter bar;
how the timeline is held in code; the wording of the wheel labels, from the gear table; how the drawn line in chapter 7
is laid out. The pieces it needs exist in `web/src/scene/viewer.ts` (`setApart`, `setInside`, `isolate`, `setMood`,
`eclipseBeat`, `view`), `web/src/ui/cosmos.ts` (the sky), `showFragment` and `setSurvives` in `web/src/main.ts`, and
`tools/narration.py`, whose service returns a time for every letter, which gives the captions and cues their timing.

## 7. How we will know it works

The time, added up:

| Chapter | Words | Speech | Without words | Starts at |
|---|---|---|---|---|
| 1. The lump | 35 | 18 s | 3 s: light up, look | 0:00 |
| 2. What was inside | 41 | 21 s | 3 s: case closes | 0:20 |
| 3. Your turn | 32 | 16 s | 9 s: 8 s hand-over | 0:44 |
| 4. The face | 38 | 19 s | 2 s: glide in | 1:09 |
| 5. Mars turns back | 51 | 26 s | 8 s: the run to the stop, and the catch | 1:30 |
| 6. Open it | 45 | 23 s | 8 s: 6 s hand-over | 2:04 |
| 7. The pin and the slot | 49 | 25 s | 3 s: glide in | 2:35 |
| 8. The eclipse | 69 | 35 s | 14 s: 6 s hand-over, 5 s winding, the red Moon | 3:02 |
| 9. The real sky | 43 | 22 s | 4 s: glide round, the gap | 3:51 |
| 10. Yours | 23 | 12 s | 3 s: crank stops | 4:17 |
| Ends | 426 | 215 s | 57 s | 4:32 |

1. A script plays the show from the button with no further input, in a real browser: it reaches the end card in 3:50 to
   4:40 with no errors, and saves a picture every two seconds, which are looked at.
2. Tests: each hand-over times out; jumping to a chapter gives the same scene as playing to it; the dates (Mars stops
   at 1.396 and again at 1.593; the Moon's cycle 1.62 to 1.695; no marked cell between the 14th and the 20th; the eclipse
   at 1.538; the 54 degree gap at 9.98) still hold on the current gear table; no caption is longer than two lines at 390
   pixels wide.
3. Played by hand at 1440x900 and 390x844, with the sound off, with reduced motion, by keyboard alone, and on a weak
   computer. The stand-in for a school laptop is integrated graphics at 1366x768 with the processor slowed four times in
   Chrome: 30 frames a second there, and where a machine cannot, the exhibit's own guard steps the picture down rather than
   letting it stutter. A real school laptop is worth one try before release.
4. Every line of the script is checked once more against its source before it is recorded.
