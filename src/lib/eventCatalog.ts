/**
 * THE FIXED LIST OF EVENTS (from the organisers' brochure).
 *
 * Events are not added, deleted or edited in the admin: they live here. The admin only sets each event's status
 * (Hidden, Coming Soon, Registration Open, Registration Closed). On start-up the server writes this list into
 * the database: names, sport line, team size, who may play, entry limit, one per college and rules are always
 * taken from here; the status the admin set is kept. Change an event here and redeploy.
 *
 * capacity 0 = no limit. kind "team" with min = max = 2 is a doubles pair.
 * Rules: one per line; "- " starts a bullet, a line ending in ":" is a heading.
 */
import type { Gender } from "./eventRules";

export interface CatalogEvent {
  slug: string;
  name: string;
  /** shown under the name on the event card */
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

const PADEL_RULES = (mixed: boolean) => `Entry:
- ${mixed ? "Each pair is 1 male and 1 female player." : "Each pair is 2 male players."}
- Each college may enter only one pair per category.
- A player cannot play in both Padel categories (Men's and Mixed).
Format:
- Single-elimination knockout.
- Round of 16, Quarter-finals and Semi-finals: a short set (first to 4 games).
- Final: one set to 6 games.
- Standard padel rules and scoring, with a Golden Point at deuce (next point wins the game).
On the day:
- Carry a valid college ID and report by 8:30 AM.
- Proper sports attire and court-appropriate shoes.
- A pair absent 15 minutes after its scheduled slot loses by walkover.
- The umpire's decision is final.`;

const PICKLE_RULES = (mixed: boolean) => `Entry:
- ${mixed ? "Each pair is 1 male and 1 female player." : "Men's singles: one male player."}
- Each college may enter only one ${mixed ? "pair" : "player"} per category.
- Players may enter both Men's Singles and Mixed Doubles, if they are ready when called.
Format:
- Single-elimination knockout.
- Quarter-finals and Semi-finals: one game to 11 points.
- Final: best of 3 games to 11 points.
- Win by 2 points in every game. Standard pickleball rules and scoring.
On the day:
- Carry a valid college ID and report by 8:30 AM.
- Proper sports attire and non-marking court shoes.
- ${mixed ? "A pair" : "A player"} absent 15 minutes after the scheduled slot loses by walkover.
- The umpire's decision is final.`;

const CRICKET_RULES = (n: number) => `Rules:
- Standard cricket rules apply.
- Each match is 5 overs per side (one innings each; the higher score wins).
- Each team must field exactly ${n} players.
- Umpire decisions are final.
- Play with sportsmanship and respect for opponents and officials.`;

const FOOTBALL_CONDUCT = `Attire & conduct:
- Matching numbered jerseys, suitable football footwear (no metal studs, no bare feet) and shin guards are mandatory.
- Zero tolerance for smoking, vaping or alcohol: the team is disqualified at once.
- The referee's decision is final.`;

const FOOTBALL_ENTRY = `Eligibility & check-in:
- Registered college students only; a valid College ID and Government ID are mandatory.
- Maximum 1 team per college.
- Report 45 minutes before kick-off; check-in closes 10 minutes after reporting time.
- A team not on the pitch within 10 minutes of the scheduled kick-off forfeits by walkover.`;

const TT_RULES = (extra: string) => `When & where:
- 14th February 2027, 10:00 AM to 5:00 PM, ATLAS SkillTech University, Mumbai.
${extra}Rules:
- Standard ITTF rules apply for serving and gameplay.
- Standard balls and approved rackets are used (players may bring their own rackets).
- A coin toss decides serve/receive or side of the table.
- Only 1 time-out (2 minutes) is allowed per match.`;

export const EVENT_CATALOG: CatalogEvent[] = [
  // ---------------------------------------------------------------- Indoor
  {
    slug: "table-tennis-mens-singles", name: "Spin and Smash (Men's Singles)", sport: "Table Tennis · Men's Singles",
    group: "Indoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 20, gender: "male", one_per_college: false,
    rules: TT_RULES(""),
  },
  {
    slug: "table-tennis-womens-singles", name: "Spin and Smash (Women's Singles)", sport: "Table Tennis · Women's Singles",
    group: "Indoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 12, gender: "female", one_per_college: false,
    rules: TT_RULES(""),
  },
  {
    slug: "table-tennis-doubles", name: "Spin and Smash (Doubles)", sport: "Table Tennis · Doubles (Men's / Women's / Mixed)",
    group: "Indoor Sports", kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "open", one_per_college: false,
    rules: TT_RULES(`Pairs:
- A pair may be 2 male players, 2 female players, or 1 male + 1 female.
- No partner change is allowed once registration is complete.
`),
  },
  {
    slug: "pool", name: "Cue Chaos", sport: "Pool · Open Category",
    group: "Indoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 16, gender: "open", one_per_college: false,
    rules: `When & where:
- 14th February 2027, 10:00 AM to 5:00 PM, ATLAS SkillTech University, Mumbai.
Rules:
- 1v1 format (Solid Balls vs Striped Balls).
- A legal break pockets at least one ball or drives four object balls to the cushions.
- Pot all seven of your balls before attempting the 8-ball.
- Any foul gives the opponent ball-in-hand anywhere on the table.
- After contacting your own ball you must pot a ball or hit a cushion (no "total snooker" relief).
- An 8-ball pocketed on the break is spotted back on its mark.
- Organisers' and referees' decisions are final.`,
  },
  {
    slug: "fifa", name: "Last Whistle", sport: "FIFA (FC26 on PS5) · Open Category",
    group: "Indoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 24, gender: "open", one_per_college: false,
    rules: `When & where:
- 14th February 2027, 10:30 AM to 5:00 PM, ATLAS SkillTech University, Mumbai.
Rules:
- 6-minute halves (12-minute match).
- Organiser-provided controllers only; personal controllers are not allowed.
- A tie at full time goes to extra time, then penalties.
- Pausing during open play is strictly prohibited.
- The organiser's decision is final on unauthorised pauses or technical glitches.`,
  },
  {
    slug: "f1-simulator", name: "F1 Overdrive", sport: "F1 Simulator · Open Category",
    group: "Indoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 20, gender: "open", one_per_college: false,
    rules: `When & where:
- 14th February 2027, 10:30 AM to 5:00 PM, ATLAS SkillTech University, Mumbai.
Rules:
- Knockout format, racing head-to-head.
- Choose your assists before the race; they cannot be changed during it.
- Tracks are decided by a coin toss between the drivers.
- The driver with the higher finishing position wins.
- Points or penalties are deducted for rule violations, unsafe driving or unsporting conduct.`,
  },
  {
    slug: "bgmi", name: "Battleground Domination", sport: "BGMI · TPP Squad",
    group: "Indoor Sports", kind: "team", team_min: 4, team_max: 5, capacity: 22, gender: "open", one_per_college: false,
    rules: `When & where:
- 14th February 2027, 10:00 AM to 5:00 PM, ATLAS SkillTech University, Mumbai.
Squad:
- 4 main players, plus 1 optional substitute.
Rules:
- BGMI Custom Rooms (TPP Squad); maps are chosen by the organisers before each round.
- Score = placement points + kill points (normal kill = 1 point; pan kill = 3 points).
- Mobile phones only: no iPads/tablets, emulators, triggers, controllers or hacks (instant disqualification).
- Bring your own device with stable internet; join the waiting room at least 10 minutes before the match.
- Organisers' and referees' decisions are final.`,
  },
  {
    slug: "valorant", name: "5v5 Frenzy", sport: "Valorant · 5v5",
    group: "Indoor Sports", kind: "team", team_min: 5, team_max: 7, capacity: 0, gender: "open", one_per_college: false,
    rules: `When & where:
- Online matches: 5th to 8th February 2027.
- Lower Final, Upper Final and Grand Final: offline on 10th February 2027 (venue and timings to be announced).
Squad:
- 5 main players, plus up to 2 optional substitutes.
Rules:
- Join the lobby on time; a delay of more than 10 minutes may mean forfeiting.
- Zero tolerance for cheats, hacks, scripts, macros, exploits, smurfing or account sharing.
- One 5-minute tactical pause per team per match.
- If a player disconnects, the match continues unless an admin rules otherwise.
- Submit a screenshot of the final scoreboard after each game.`,
  },
  {
    slug: "vr-arcade", name: "VR Challenge", sport: "VR · Open Category (to be confirmed)",
    group: "Indoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 20, gender: "open", one_per_college: false,
    start: "hidden",
    rules: `Status:
- This event is not confirmed yet.
- 14th February 2027 at ATLAS SkillTech University, Mumbai. Time slot and rules will be shared once it is confirmed.`,
  },
  // ---------------------------------------------------------------- Outdoor
  {
    slug: "cricket-9v9", name: "Beyond the Boundary (9v9)", sport: "Cricket · Turf, 9 a side",
    group: "Outdoor Sports", kind: "team", team_min: 9, team_max: 9, capacity: 0, gender: "open", one_per_college: false,
    rules: CRICKET_RULES(9),
  },
  {
    slug: "cricket-11v11", name: "Beyond the Boundary (11v11)", sport: "Cricket · Turf, 11 a side",
    group: "Outdoor Sports", kind: "team", team_min: 11, team_max: 11, capacity: 0, gender: "open", one_per_college: false,
    rules: CRICKET_RULES(11),
  },
  {
    slug: "cricket-six-a-side", name: "Six-a-Side", sport: "Cricket · 6 a side",
    group: "Outdoor Sports", kind: "team", team_min: 6, team_max: 6, capacity: 16, gender: "open", one_per_college: false,
    rules: `Format:
- Exactly 6 players per team; up to 16 teams in a straight knockout (Round of 16, Quarter-finals, Semi-finals, Grand Finale).
- Each innings is 5 overs, with a strict limit of 15 minutes per match (7.5 minutes per innings).
Timings:
- Teams report by 9:00 AM.
- Mandatory briefing 9:30 AM to 9:50 AM; matches start sharp at 10:00 AM.
Rules:
- Special rule: the player who has not bowled must open the batting.
- A tie is decided by a Super Over (subject to the organisers' time arrangements).
- The umpire's decision is final; sportsmanship and discipline are expected from everyone.`,
  },
  {
    slug: "football-girls", name: "ATLAS Champions League (Girls)", sport: "Football · Girls 5 a side",
    group: "Outdoor Sports", kind: "team", team_min: 5, team_max: 8, capacity: 12, gender: "female", one_per_college: true,
    rules: `Squad:
- 5 on the pitch (including the goalkeeper) + up to 3 substitutes.
- 5 players are required at check-in; at least 4 to start or continue a match.
${FOOTBALL_ENTRY}
Format & scoring:
- 3 groups of 4 teams; the 3 group winners and the best 2nd-placed team go to the semi-finals.
- Two 7-minute halves with a 1-minute half-time (20-minute slot).
- Win = 3 points, Draw = 1 point, Loss = 0 points.
- Knockout matches that are level go straight to a 3-kick penalty shootout.
Gameplay:
- Sideline restarts are stationary kick-ins (no direct goal from a kick-in).
- No offside. No slide tackles.
- Unlimited rolling substitutions at the halfway line.
- Opponents stand at least 3 m away at restarts.
${FOOTBALL_CONDUCT}`,
  },
  {
    slug: "football-boys", name: "ATLAS Champions League (Boys)", sport: "Football · Boys 9 a side",
    group: "Outdoor Sports", kind: "team", team_min: 9, team_max: 12, capacity: 12, gender: "male", one_per_college: true,
    rules: `Squad:
- 9 on the pitch (including the goalkeeper) + up to 3 substitutes.
- At least 7 players to start or continue a match.
${FOOTBALL_ENTRY}
Format & scoring:
- 3 groups of 4 teams; the 3 group winners and the best 2nd-placed team go to the semi-finals.
- Two 12-minute halves with a 3-minute half-time (35-minute slot).
- Win = 3 points, Draw = 1 point, Loss = 0 points.
- Knockout matches that are level go straight to a 5-kick penalty shootout.
Gameplay:
- Sideline restarts are throw-ins.
- No offside.
- Unlimited rolling substitutions at the halfway line.
- Opponents stand at least 7 m away at restarts.
${FOOTBALL_CONDUCT}`,
  },
  {
    slug: "padel-mens-doubles", name: "Rally Royale (Men's Doubles)", sport: "Padel · Men's Doubles",
    group: "Outdoor Sports", kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "male", one_per_college: true,
    exclusive: "padel", rules: PADEL_RULES(false),
  },
  {
    slug: "padel-mixed-doubles", name: "Rally Royale (Mixed Doubles)", sport: "Padel · Mixed Doubles",
    group: "Outdoor Sports", kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "mixed", one_per_college: true,
    exclusive: "padel", rules: PADEL_RULES(true),
  },
  {
    slug: "pickleball-mens-singles", name: "Dink Dynasty (Men's Singles)", sport: "Pickleball · Men's Singles",
    group: "Outdoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 8, gender: "male", one_per_college: true,
    rules: PICKLE_RULES(false),
  },
  {
    slug: "pickleball-mixed-doubles", name: "Dink Dynasty (Mixed Doubles)", sport: "Pickleball · Mixed Doubles",
    group: "Outdoor Sports", kind: "team", team_min: 2, team_max: 2, capacity: 8, gender: "mixed", one_per_college: true,
    rules: PICKLE_RULES(true),
  },
  {
    slug: "spikeball", name: "Roundnet Showdown", sport: "Spikeball · Mixed Doubles",
    group: "Outdoor Sports", kind: "team", team_min: 2, team_max: 2, capacity: 16, gender: "mixed", one_per_college: false,
    rules: `Team:
- Mixed doubles: 1 male and 1 female player.
- No substitutes once the tournament begins.
Check-in & attire:
- A valid Government ID and College ID are mandatory.
- Report at least 30 minutes before your match; more than 10 minutes late may mean a walkover.
- Sportswear and sports shoes.
Format & scoring:
- 16-team single-elimination bracket.
- Round 1 to Semi-finals: best of 3 sets. Final: best of 5 sets.
- Every set is played to 15 points (win by 2).
Gameplay:
- Standard roundnet rules: up to 3 alternating touches to return the ball onto the net.
- No double hits, carries or obstructing the defender.`,
  },
  {
    slug: "1v1", name: "1V1 Showdown", sport: "Football · 1 vs 1",
    group: "Outdoor Sports", kind: "individual", team_min: 1, team_max: 1, capacity: 70, gender: "open", one_per_college: false,
    rules: `Format:
- Individual 1v1 with a neutral goalkeeper.
- 14 groups of 5 players; each player plays 2 group matches.
- The top 2 of each group go to the Round of 32 knockout.
Match rules & scoring:
- A match lasts 2 minutes (at most 2:30) and ends as soon as a player reaches 3 points.
- Goal = 2 points; winning possession or clearing the ball out of bounds = 1 point.
- A tied group match goes to Golden Goal.
- Tied group standings and knockout draws are decided by sudden-death penalties (1 kick each).
- Group points: Win = 3, Draw = 1, Loss = 0.
Conduct:
- No smoking, vaping or alcohol. No abusive language or aggressive behaviour.
- Referee decisions are final.`,
  },
];

export const catalogEvent = (slug: string) => EVENT_CATALOG.find((e) => e.slug === slug);
