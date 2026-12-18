/**
 * THE EVENTS AND THEIR DEFAULTS (from the organisers' sheets "ALPHA WEBSITE" indoor and outdoor).
 *
 * Events are not added or deleted in the admin: they live here. On start-up the server writes this list into the
 * database. In the admin an organiser may edit an event's name, sport name, category, type, team min/max, entry
 * cap and rules; an edited event keeps its edits, and "Reset to default" puts these values back. Who may play
 * (boys / girls / mixed), one entry per college and the Padel rule are always taken from here. The admin also
 * sets each event's status (Hidden, Coming Soon, Registration Open, Registration Closed).
 *
 * capacity 0 = no limit. kind "team" with min = max = 2 is a doubles pair.
 * Rules: one per line; "- " starts a bullet, a line ending in ":" is a heading.
 */
import type { Gender } from "./eventRules";

export interface CatalogEvent {
  slug: string;
  name: string;
  /** the sport, shown under the name on the event card */
  sport: string;
  group: "Indoor Sports" | "Outdoor Sports";
  kind: "individual" | "team";
  team_min: number;
  team_max: number;
  capacity: number;
  gender: Gender;
  one_per_college: boolean;
  /** a player may enter only one event with the same tag (Padel: Men's or Mixed, not both) */
  exclusive?: string;
  /** status the first time the event is created (later the admin's choice is kept) */
  start?: "hidden" | "coming_soon";
  rules: string;
}

// The rules as written in the organisers' sheets, one bullet per line.
const R = (...lines: string[]) => lines.map((l) => `- ${l}`).join("\n");

const TT_DAY = "Scheduled on 14th February 2027 (10:00 AM – 5:00 PM) at ATLAS SkillTech University, Mumbai.";
const ITTF = "Standard ITTF rules apply for serving and gameplay.";
const BALLS = "Standard balls and approved rackets are used (players may bring their own rackets).";
const TT_SINGLES = R(TT_DAY, ITTF, BALLS, "A coin toss decides serve/receive or side of the table.", "Only 1 time-out (2 minutes) is allowed per match.");

const CRICKET = (n: number) => R(
  "Standard cricket rules apply.",
  "Each match is 5 overs per side (one innings each; higher score wins).",
  `Each team must field exactly ${n} players.`,
  "Umpire decisions are final.",
  "Play with sportsmanship and respect for opponents and officials.",
);

const FOOTBALL_ENTRY = "Eligibility & Check-in: Registered college students only; valid College ID and Government ID mandatory. Report 45 minutes before kick-off; check-in closes 10 minutes after reporting time. Teams not on pitch within 10 minutes of scheduled kick-off forfeit by walkover.";
const FOOTBALL_CONDUCT = "Attire & Conduct: Matching numbered jerseys, suitable football footwear (no metal studs/bare feet), and mandatory shin guards. Zero tolerance for smoking, vaping, or alcohol (results in immediate team disqualification). Referee's decision is final.";

const PADEL_PLAY = [
  "Single-elimination knockout format: Round of 16, Quarter-finals, and Semi-finals are played as a short set (first to 4 games); Final is one set to 6 games.",
  "Standard padel rules and scoring apply, with a Golden Point at deuce (next point wins the game).",
  "Players must carry a valid college ID, report by 8:30 AM, and wear proper sports attire with court-appropriate shoes.",
  "Pairs absent 15 minutes after their scheduled slot lose by walkover. Umpire's decision is final.",
];
const PICKLE_PLAY = [
  "Single-elimination knockout format: Quarter-finals and Semi-finals are a single game to 11 points; Final is best-of-3 games to 11 points (win by 2 points in every game).",
  "Standard pickleball rules and scoring apply.",
  "Players must carry a valid college ID, report by 8:30 AM, and wear proper sports attire with non-marking court shoes.",
];

const IN = "Indoor Sports" as const, OUT = "Outdoor Sports" as const;

export const EVENT_CATALOG: CatalogEvent[] = [
  // ---------------------------------------------------------------- Indoor · Sports
  {
    slug: "pool", name: "Cue Chaos", sport: "Pool — Open Category",
    group: IN, kind: "individual", team_min: 1, team_max: 1, capacity: 16, gender: "open", one_per_college: false,
    rules: R(
      "Played in a 1v1 format (Solid Balls vs. Striped Balls); 14th February 2027 (10:00 AM – 5:00 PM) at ATLAS SkillTech University, Mumbai.",
      "A legal break requires pocketing at least one ball or driving four object balls to the cushions.",
      "Players must pot all seven of their assigned balls before attempting the 8-ball.",
      "Any foul grants the opponent ball-in-hand anywhere on the table.",
      "After contacting their own ball, a player must either pot a ball or hit a cushion (no \"total snooker\" relief).",
      "If the 8-ball is pocketed on the break, it is spotted back on its designated mark.",
      "Organisers' and referees' decisions are final.",
    ),
  },
  {
    slug: "table-tennis-mens-singles", name: "Spin and Smash (Men's Singles)", sport: "Table Tennis — Men's Singles",
    group: IN, kind: "individual", team_min: 1, team_max: 1, capacity: 20, gender: "male", one_per_college: false,
    rules: TT_SINGLES,
  },
  {
    slug: "table-tennis-womens-singles", name: "Spin and Smash (Women's Singles)", sport: "Table Tennis — Women's Singles",
    group: IN, kind: "individual", team_min: 1, team_max: 1, capacity: 12, gender: "female", one_per_college: false,
    rules: TT_SINGLES,
  },
  {
    slug: "table-tennis-doubles", name: "Spin and Smash (Doubles)", sport: "Table Tennis — Doubles (Men's / Women's / Mixed)",
    group: IN, kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "open", one_per_college: false,
    rules: R(TT_DAY,
      "Doubles pairs may consist of 2 female players, 2 male players, or 1 male + 1 female player.",
      "No partner change is permitted once registration is complete.",
      ITTF, BALLS,
      "A coin toss decides serve/receive or side; only 1 time-out (2 minutes) is allowed."),
  },
  // ---------------------------------------------------------------- Indoor · e-Sports
  {
    slug: "fifa", name: "Last Whistle", sport: "FIFA PS5 — Open Category",
    group: IN, kind: "individual", team_min: 1, team_max: 1, capacity: 24, gender: "open", one_per_college: false,
    rules: R(
      "Scheduled on 14th February 2027 (10:30 AM – 5:00 PM) at ATLAS SkillTech University, Mumbai.",
      "Each match consists of 6-minute halves (12-minute full match).",
      "Players must use organiser-provided controllers (personal controllers are not allowed).",
      "Matches tied at full time proceed to extra time, followed by penalties if still tied.",
      "Pausing during open play is strictly prohibited.",
      "The Tournament Organiser's decision is final in case of unauthorised pauses or technical glitches.",
    ),
  },
  {
    slug: "f1-simulator", name: "F1 Overdrive", sport: "F1 Simulator — Open Category",
    group: IN, kind: "individual", team_min: 1, team_max: 1, capacity: 20, gender: "open", one_per_college: false,
    rules: R(
      "Scheduled on 14th February 2027 (10:30 AM – 5:00 PM) at ATLAS SkillTech University, Mumbai.",
      "Knockout format racing head-to-head.",
      "Assists may be chosen by participants beforehand and cannot be changed during the race.",
      "Tracks are decided by a coin toss between participants.",
      "The driver with the higher finishing position wins.",
      "Points/penalties will be deducted for rule violations, unsafe driving, or unsporting conduct.",
    ),
  },
  {
    slug: "bgmi", name: "Battleground Domination", sport: "BGMI — Free Composition (TPP Squad)",
    group: IN, kind: "team", team_min: 4, team_max: 5, capacity: 22, gender: "open", one_per_college: false,
    rules: R(
      "Scheduled on 14th February 2027 (10:00 AM – 5:00 PM) at ATLAS SkillTech University, Mumbai.",
      "Substitutes are optional (a team may compete with 4 main players or include 1 optional substitute).",
      "Played in BGMI Custom Rooms (TPP Squad mode); maps are selected by organisers before each round.",
      "Scoring combines placement points and kill points (normal kill = 1 point; pan kill = 3 points total).",
      "Mobile phones only—iPads/tablets, emulators, triggers, controllers, and third-party hacks/software are strictly prohibited (violation results in immediate disqualification).",
      "Players must bring their own devices and ensure stable internet connectivity, joining the waiting room at least 10 minutes before the scheduled match time.",
      "Organisers' and referees' decisions are final.",
    ),
  },
  {
    slug: "valorant", name: "5v5 Frenzy", sport: "Valorant — Free Composition (5v5)",
    group: IN, kind: "team", team_min: 5, team_max: 7, capacity: 0, gender: "open", one_per_college: false,
    rules: R(
      "Standard 5v5 tournament: Online matches run 5th–8th February 2027, while Lower Finals, Upper Finals, and Grand Finals take place offline on 10th February 2027 (venue & timings TBD).",
      "Substitutes are optional (teams may register 5 main players and optionally include up to 2 substitutes).",
      "Teams must join the lobby on time; delays exceeding 10 minutes may result in forfeiture.",
      "Zero tolerance for cheats, hacks, scripts, macros, exploits, smurfing, or account sharing.",
      "Each team is allowed one 5-minute tactical pause per match.",
      "In case of a player disconnect, the match continues unless an admin rules otherwise.",
      "Teams must submit a screenshot of the final scoreboard after each game.",
    ),
  },
  {
    slug: "vr-arcade", name: "VR (To be confirmed)", sport: "VR — Open Category",
    group: IN, kind: "individual", team_min: 1, team_max: 1, capacity: 20, gender: "open", one_per_college: false,
    start: "hidden",
    rules: R(
      "Event status is currently unconfirmed.",
      "Scheduled Date: 14th February 2027 at ATLAS SkillTech University, Mumbai (time slot and rules to be confirmed once the event is finalized).",
    ),
  },
  // ---------------------------------------------------------------- Outdoor
  {
    slug: "cricket-9v9", name: "Beyond the Boundary (9v9)", sport: "Turf Cricket",
    group: OUT, kind: "team", team_min: 9, team_max: 9, capacity: 0, gender: "open", one_per_college: false,
    rules: CRICKET(9),
  },
  {
    slug: "cricket-11v11", name: "Beyond the Boundary (11v11)", sport: "Turf Cricket",
    group: OUT, kind: "team", team_min: 11, team_max: 11, capacity: 0, gender: "open", one_per_college: false,
    rules: CRICKET(11),
  },
  {
    slug: "cricket-six-a-side", name: "Six-a-Side", sport: "Six-a-Side Cricket",
    group: OUT, kind: "team", team_min: 6, team_max: 6, capacity: 16, gender: "open", one_per_college: false,
    rules: R(
      "Each team must consist of exactly 6 players; maximum of 16 teams in a straight knockout format (15 matches total across Round of 16, Quarter-finals, Semi-finals, and Grand Finale).",
      "Each innings consists of 5 overs, with a strict time limit of 15 minutes per match (7.5 minutes per innings).",
      "Teams must report by 9:00 AM, attend a mandatory briefing from 9:30 AM – 9:50 AM, and matches begin sharp at 10:00 AM.",
      "Special Rule: The player who has not bowled must open the batting.",
      "In case of a tie, the winner is decided via a Super Over (subject to organisers' time arrangements).",
      "Umpire's decision is final; all participants must maintain sportsmanship and discipline.",
    ),
  },
  {
    slug: "football-girls", name: "ATLAS Champions League (Girls)", sport: "Football — Female (Girls' 5-a-side)",
    group: OUT, kind: "team", team_min: 5, team_max: 8, capacity: 12, gender: "female", one_per_college: true,
    rules: R(FOOTBALL_ENTRY,
      "Format & Scoring: 3 groups of 4 teams (top 3 group winners + best 2nd-placed team advance to semi-finals). Two 7-minute halves, 1-minute half-time (20-minute slot). Win = 3 pts, Draw = 1 pt, Loss = 0 pts. Knockouts go straight to 3-kick penalty shootouts.",
      "Gameplay: Sideline restarts via stationary kick-ins (no direct goals from kick-ins). Offside does not apply. Slide tackles are not allowed. Unlimited rolling substitutions at the halfway line. Opponents must stand at least 3m away at restarts.",
      FOOTBALL_CONDUCT),
  },
  {
    slug: "football-boys", name: "ATLAS Champions League (Boys)", sport: "Football — Male (Boys' 9-a-side)",
    group: OUT, kind: "team", team_min: 9, team_max: 12, capacity: 12, gender: "male", one_per_college: true,
    rules: R(FOOTBALL_ENTRY,
      "Format & Scoring: 3 groups of 4 teams (top 3 group winners + best 2nd-placed team advance to semi-finals). Two 12-minute halves, 3-minute half-time (35-minute slot). Win = 3 pts, Draw = 1 pt, Loss = 0 pts. Knockouts go straight to 5-kick penalty shootouts.",
      "Gameplay: Sideline restarts via throw-ins. Offside rule is Not Applicable (per brochure). Unlimited rolling substitutions at the halfway line. Opponents must stand at least 7m away at restarts.",
      FOOTBALL_CONDUCT),
  },
  {
    slug: "padel-mens-doubles", name: "Rally Royale (Men's Doubles)", sport: "Padel — Men's Doubles",
    group: OUT, kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "male", one_per_college: true, exclusive: "padel",
    rules: R("Each college may enter only one pair per category; a player cannot participate in both Padel categories.", ...PADEL_PLAY),
  },
  {
    slug: "padel-mixed-doubles", name: "Rally Royale (Mixed Doubles)", sport: "Padel — Mixed Doubles",
    group: OUT, kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "mixed", one_per_college: true, exclusive: "padel",
    rules: R("Mixed Doubles pairs must consist of 1 male and 1 female player; each college may enter only one pair per category, and a player cannot play in both categories.", ...PADEL_PLAY),
  },
  {
    slug: "pickleball-mens-singles", name: "Dink Dynasty (Men's Singles)", sport: "Pickleball — Men's Singles",
    group: OUT, kind: "individual", team_min: 1, team_max: 1, capacity: 8, gender: "male", one_per_college: true,
    rules: R("Each college may enter only one player per category. Players may enter both Men's Singles and Mixed Doubles, provided they are ready when called.",
      ...PICKLE_PLAY, "Players absent 15 minutes after their scheduled slot lose by walkover. Umpire's decision is final."),
  },
  {
    slug: "pickleball-mixed-doubles", name: "Dink Dynasty (Mixed Doubles)", sport: "Pickleball — Mixed Doubles",
    group: OUT, kind: "team", team_min: 2, team_max: 2, capacity: 8, gender: "mixed", one_per_college: true,
    rules: R("Mixed Doubles pairs must consist of 1 male and 1 female player; each college may enter only one pair per category. Players may enter both categories if ready when called.",
      ...PICKLE_PLAY, "Pairs absent 15 minutes after their scheduled slot lose by walkover. Umpire's decision is final."),
  },
  {
    slug: "spikeball", name: "Roundnet Showdown", sport: "Spikeball — Mixed Doubles",
    group: OUT, kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "mixed", one_per_college: false,
    rules: R(
      "Team & Substitutions: Mixed doubles format (1 male and 1 female player per team). No substitute players are permitted once the tournament begins.",
      "Check-in & Attire: Valid Government-issued ID and College ID are mandatory. Players must report at least 30 minutes before their scheduled match (delays beyond 10 minutes may result in a walkover) and wear appropriate sportswear and sports shoes.",
      "Format & Scoring: 16-team single-elimination knockout bracket. Rounds 1 through Semi-finals are Best-of-3 sets; Finals are Best-of-5 sets. All sets are played to 15 points (win by 2 points).",
      "Gameplay: Standard roundnet rules apply—up to 3 alternating touches to return the ball onto the net; no double hits, carries, or defender obstruction.",
    ),
  },
  {
    slug: "1v1", name: "1V1 Showdown", sport: "1v1 Football",
    group: OUT, kind: "individual", team_min: 1, team_max: 1, capacity: 70, gender: "open", one_per_college: false,
    rules: R(
      "Format: Individual 1v1 competition with a neutral goalkeeper. 14 groups of 5 players; each participant plays 2 group-stage matches, with the top 2 from each group qualifying for the Round of 32 knockout bracket.",
      "Match Rules & Scoring: Each match lasts 2 minutes (max 2:30) and ends immediately if a player reaches 3 points. Scoring: Goal = 2 points; winning possession or clearing the ball out of bounds = 1 point. Tied group matches go to Golden Goal; tied group standings and knockout draws are decided by sudden-death penalty shootouts (1 kick each).",
      "Group Points: Win = 3 pts, Draw = 1 pt, Loss = 0 pts.",
      "Conduct: No smoking, vaping, or alcohol. No abusive language or aggressive behaviour. Referee decisions are final.",
    ),
  },
];

export const catalogEvent = (slug: string) => EVENT_CATALOG.find((e) => e.slug === slug);
