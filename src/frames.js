/* RealmForge — frame styles (E4b)
   Four frames, and a way to have none.

   The first version of the paper margin had one look and it was not optional.
   That was two mistakes in one: a chart drawn on bare canvas is a legitimate
   thing to want (for compositing, for a borderless export, for a map that will be
   cropped), and one frame is a style, not a choice.

   Each frame below is a complete treatment — margin width, paper colour, rules,
   corners — because that is what makes them read as four frames rather than four
   line weights on one. The map's own window comes from the frame, so switching
   frames changes the chart area too, which is correct: a wide margin is part of
   what a plate frame IS.

     none    no margin at all; the map runs to the edge. No paper, no rules.
     gold    the reference's frame: wide warm paper, a dark rule, a doubled gold
             line and a drawn corner scroll.
     ink     a thin, cool, almost printed frame: narrow margin, single ink rule,
             no gold, straight corner ticks. For maps that should read modern.
     plate   an engraver's plate mark: wide cream margin, fine double rule,
             a hairline at the very edge, and no ornament at all.
*/

const FRAME_STYLES = {
  none: {
    name: 'None — map to the edge',
    band: 0, lip: 0, ornament: false,
    paper: null, paperAlpha: 0, ruleInk: null, gold: false,
  },
  gold: {
    name: 'Gold — warm paper, doubled rule, scroll corners',
    band: 0.038, lip: 0.008, ornament: true,
    paper: [214, 176, 117], paperAlpha: 0.30,
    ruleInk: [43, 30, 14], gold: true,
  },
  ink: {
    name: 'Ink — narrow, cool, printed',
    band: 0.020, lip: 0.004, ornament: false, ticks: true,
    paper: [236, 232, 222], paperAlpha: 0.18,
    ruleInk: [38, 38, 42], gold: false,
  },
  plate: {
    name: 'Plate mark — wide cream, fine double rule',
    band: 0.048, lip: 0.012, ornament: false, hairline: true,
    paper: [244, 238, 224], paperAlpha: 0.22,
    ruleInk: [70, 56, 34], gold: false,
  },
};

/* The active frame, resolved with a fallback so a map saved before frames had
   names still draws. The old `S.border` values map onto the new ones:
   'gold' -> gold, 'thin' -> ink, 'none' -> none. */
function frameStyle(){
  /* The default is 'none'. The frame is a decoration you choose, not part of the
     sheet: a new map used to be born with a gold frame around it, and the
     report was "the frame is still fixed, it should be optional". The mapping
     for old saves is unchanged: 'gold' -> gold, 'thin' -> ink, 'none' -> none. */
  const k = S.frame || (S.border === 'thin' ? 'ink' : S.border === 'gold' ? 'gold' : 'none');
  return FRAME_STYLES[k] ? k : 'none';
}
function frameSpec(){ return FRAME_STYLES[frameStyle()]; }
