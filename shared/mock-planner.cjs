/* Scripted mock "model" with the same interface as the real LLM providers:
 *   { name, model, ready, reason, chat({ system, messages, tools, signal }) }
 * It needs no key and no network. It calls the 4 tools in order with inputs
 * derived from the idea (a keyword-matched profile plus a deterministic,
 * idea-seeded variation), then writes a short verdict from the real tool
 * results. Same idea in, same run out; a different idea gives different
 * inputs and results. Every number it supplies is an illustrative assumption.
 * Used by the Node mock provider (agent/llm/mock.mjs) and the in-browser
 * offline mode. UMD: CommonJS in Node, `CofounderMock` global in the browser.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CofounderMock = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var TOOL_ORDER = ["size_market", "scan_competitors", "draft_landing_page", "score_pitch"];
  var KEYS = ["problem", "market", "differentiation", "feasibility", "business_model"];
  var ACCENTS = ["#7c5cff", "#00b8e6", "#3ddc97", "#ff7a59", "#ffb020", "#ff5ca8"];

  function comp(name, kind, strengths, weaknesses) {
    return { name: name, kind: kind, strengths: strengths, weaknesses: weaknesses };
  }
  function feat(title, body) { return { title: title, body: body }; }

  // Keyword-matched idea profiles. All numbers are illustrative placeholders.
  var PROFILES = [
    {
      id: "food",
      re: /food|meal|cook|recipe|restaurant|snack|coffee|grocer|dining|chef|bakery|lunch|dinner/gi,
      segment: "Busy home cooks", customers: 2000000, price: 72, serve: 0.25, win: 0.04,
      names: ["ForkFlow", "PlateUp", "MealMate", "PantryPal"],
      pain: "deciding what to eat and wasting groceries",
      competitors: [
        comp("Recipe sites and videos", "indirect", ["Free", "Huge variety"], ["Not personalized", "Plans fall apart midweek"]),
        comp("Meal-kit subscriptions", "direct", ["Convenient", "Pre-portioned"], ["Expensive per meal", "Lots of packaging"]),
        comp("Delivery apps", "indirect", ["Fast", "Everywhere"], ["High fees", "Not cheap or healthy every day"]),
        comp("Notes app + memory", "status_quo", ["Free"], ["Groceries go to waste"]),
      ],
      edge: "Personalized weekly plans built from what is already in the fridge, so fewer groceries go to waste",
      features: [
        feat("Plan the week fast", "A week of meals picked around your schedule, budget and taste."),
        feat("Use what you have", "Recipes start from what is already in your fridge, so less food gets thrown out."),
        feat("One-tap shopping list", "A list sorted by aisle, ready before you leave the house."),
      ],
      cta: "Get my first plan",
      scores: { problem: 7, market: 7, differentiation: 5, feasibility: 8, business_model: 6 },
    },
    {
      id: "pets",
      re: /\bpets?\b|\bdogs?\b|\bcats?\b|puppy|kitten|\bvet\b|veterinar/gi,
      segment: "Dog and cat owners in cities", customers: 3000000, price: 96, serve: 0.2, win: 0.03,
      names: ["PawPal", "Wagly", "FetchFriend"],
      pain: "finding trusted, last-minute pet care",
      competitors: [
        comp("Friends and neighbors", "status_quo", ["Free", "High trust"], ["Not available last minute", "Awkward to keep asking"]),
        comp("Pet-sitting marketplaces", "direct", ["Large network", "Booking built in"], ["Hard to judge trust", "Booking fees add up"]),
        comp("Kennels and daycare", "indirect", ["Professional staff"], ["Stressful for pets", "Fixed hours"]),
        comp("Neighborhood social groups", "status_quo", ["Local"], ["No trust or payments built in"]),
      ],
      edge: "Verified local sitters you can book last minute, with trust and payments built in",
      features: [
        feat("Verified sitters", "Every sitter is checked and reviewed by owners nearby."),
        feat("Last-minute booking", "Find someone tonight, not next week."),
        feat("Photo updates", "See how your pet is doing while you are away."),
      ],
      cta: "Find a sitter",
      scores: { problem: 7, market: 6, differentiation: 5, feasibility: 7, business_model: 7 },
    },
    {
      id: "study",
      re: /study|tutor|class|course|learn|homework|exam|school|teach|lecture|education/gi,
      segment: "College students", customers: 2000000, price: 48, serve: 0.3, win: 0.05,
      names: ["StudyLoop", "CramCoach", "NoteNest"],
      pain: "studying hard without knowing what to focus on",
      competitors: [
        comp("Group chats and shared docs", "status_quo", ["Free", "Everyone already uses them"], ["Not organized around the exam", "Hard to find what matters"]),
        comp("Paid tutoring", "indirect", ["Personal attention"], ["Expensive", "Hard to schedule"]),
        comp("Generic AI chatbots", "indirect", ["Instant answers", "Free tiers"], ["Not tied to your course", "Easy to over-rely on"]),
        comp("Campus study centers", "status_quo", ["Free for students"], ["Limited hours"]),
      ],
      edge: "Practice built from your own course material, organized around what is on the exam",
      features: [
        feat("Your course, not the internet", "Practice questions come from your own notes and slides."),
        feat("Focus on what matters", "See which topics are on the exam and where you are weakest."),
        feat("Study together", "Share sets with classmates and quiz each other."),
      ],
      cta: "Join the beta",
      scores: { problem: 7, market: 6, differentiation: 5, feasibility: 8, business_model: 4 },
    },
    {
      id: "fitness",
      re: /fitness|workout|\bgym|running|yoga|health|wellness|sleep|diet|nutrition|therap|mental/gi,
      segment: "Young adults building a fitness habit", customers: 4000000, price: 84, serve: 0.2, win: 0.03,
      names: ["RepRoute", "FitLoop", "Stride"],
      pain: "staying consistent after the first few weeks",
      competitors: [
        comp("Free workout videos", "indirect", ["Free", "Endless variety"], ["No accountability", "Not personalized"]),
        comp("Fitness tracking apps", "direct", ["Polished", "Big brands"], ["Data without motivation", "Subscription fatigue"]),
        comp("Personal trainers", "indirect", ["Accountability", "Expert form checks"], ["Expensive"]),
        comp("Going it alone", "status_quo", ["Free"], ["Easy to quit"]),
      ],
      edge: "Personalized plans with real accountability from a small group, so it is harder to quit",
      features: [
        feat("Plans that adapt", "Workouts adjust to your week, your energy and your progress."),
        feat("Accountability crew", "A small group that notices when you skip."),
        feat("Streaks that matter", "Celebrate consistency, not just personal records."),
      ],
      cta: "Start my plan",
      scores: { problem: 6, market: 7, differentiation: 4, feasibility: 8, business_model: 6 },
    },
    {
      id: "farm",
      b2b: true,
      re: /farm|harvest|garden|crop|agricultur|grower|orchard|vineyard|ranch/gi,
      segment: "Small and mid-size farms", customers: 200000, price: 600, serve: 0.3, win: 0.05,
      names: ["FieldShift", "HarvestHands", "Furrow"],
      pain: "finding reliable help during short, intense seasons",
      competitors: [
        comp("Spreadsheets + group chats", "status_quo", ["Free", "Everyone already uses them"], ["Manual coordination", "No trust or payments built in"]),
        comp("Generic job boards", "indirect", ["Large existing audience"], ["Not built for seasonal farm work", "Low trust between strangers"]),
        comp("Local word of mouth", "status_quo", ["High trust"], ["Does not scale", "Hard to discover"]),
        comp("Labor contractors", "direct", ["Can supply crews fast"], ["High fees", "Little flexibility"]),
      ],
      edge: "Purpose-built matching with trust, scheduling and payments in one place",
      features: [
        feat("Smart matching", "Find the right match in minutes instead of chasing replies across group chats."),
        feat("Built-in trust", "Profiles, reviews and verification so both sides know who they are dealing with."),
        feat("Scheduling and payments", "Book, confirm and pay in one place, with no spreadsheets."),
      ],
      cta: "Join the waitlist",
      scores: { problem: 7, market: 6, differentiation: 6, feasibility: 8, business_model: 5 },
    },
    {
      id: "money",
      re: /money|budget|financ|invest|\bbank|saving|loan|credit|crypto|\btax|expense|split the bill/gi,
      segment: "Students and recent grads managing money", customers: 3000000, price: 36, serve: 0.25, win: 0.04,
      names: ["Centsible", "PennyPath", "StashSense"],
      pain: "never quite knowing where the money went",
      competitors: [
        comp("Banking apps", "indirect", ["Already installed", "Free"], ["Show history, not advice", "Generic for everyone"]),
        comp("Budgeting apps", "direct", ["Detailed tracking"], ["Tedious setup", "People stop using them"]),
        comp("Spreadsheets", "status_quo", ["Flexible", "Free"], ["Manual entry"]),
        comp("Asking parents", "status_quo", ["High trust"], ["Awkward", "Not always informed"]),
      ],
      edge: "Simple weekly advice instead of tedious tracking, with no manual entry",
      features: [
        feat("Weekly money check-in", "Five minutes on Sunday tells you where the week's money went."),
        feat("Goals you can see", "Save for the trip, the laptop or the emergency fund, one step at a time."),
        feat("Plain-language tips", "Advice written for real life, not for finance majors."),
      ],
      cta: "Get early access",
      scores: { problem: 6, market: 7, differentiation: 4, feasibility: 6, business_model: 5 },
      notes: { feasibility: "Handling financial data means extra security and compliance work from day one." },
    },
    {
      id: "housing",
      re: /housing|\brent|roommate|apartment|\bdorm|lease|sublet|landlord|real estate/gi,
      segment: "Students and young renters", customers: 2500000, price: 40, serve: 0.3, win: 0.04,
      names: ["NestMatch", "Roomly", "SubletSquad"],
      pain: "finding a trustworthy roommate or sublet in time",
      competitors: [
        comp("Social media housing groups", "status_quo", ["Free", "Where people already look"], ["Scams and low trust", "Posts get buried"]),
        comp("Big rental listing sites", "indirect", ["Lots of listings"], ["Not built for roommates or sublets", "Fees"]),
        comp("Friends of friends", "status_quo", ["High trust"], ["Small pool"]),
        comp("Roommate-matching apps", "direct", ["Built for matching"], ["Small local networks", "Thin profiles"]),
      ],
      edge: "Verified profiles and compatibility matching for roommates and sublets, with no scams",
      features: [
        feat("Verified renters", "Everyone is a real, checked person, so scams stay out."),
        feat("Compatibility match", "Sleep schedules, budgets and habits, matched before you meet."),
        feat("Sublet in a weekend", "List, match and sign without chasing strangers online."),
      ],
      cta: "Find my match",
      scores: { problem: 8, market: 6, differentiation: 6, feasibility: 7, business_model: 5 },
    },
    {
      id: "events",
      re: /event|party|concert|music|meetup|social|friend|dating|festival|ticket|nightlife/gi,
      segment: "College students and young professionals", customers: 3000000, price: 30, serve: 0.25, win: 0.04,
      names: ["Gatherly", "SceneSync", "Plansy"],
      pain: "finding out what is happening and who is going",
      competitors: [
        comp("Group chats", "status_quo", ["Free", "Everyone already uses them"], ["Plans get lost in the noise", "Hard to discover new events"]),
        comp("Social media stories", "indirect", ["Huge reach"], ["Easy to miss", "No RSVP or tickets"]),
        comp("Ticketing platforms", "direct", ["Payments built in"], ["Only big events", "High fees"]),
        comp("Flyers and word of mouth", "status_quo", ["Local"], ["Hard to discover new events"]),
      ],
      edge: "One feed of local events with RSVPs and tickets, so plans are easy to discover and never lost",
      features: [
        feat("Everything nearby", "One feed of what is happening this week, close to you."),
        feat("See who is going", "Know which friends are in before you commit."),
        feat("RSVP and pay in one tap", "Tickets and guest lists without the spreadsheet."),
      ],
      cta: "Get the app",
      scores: { problem: 6, market: 6, differentiation: 5, feasibility: 7, business_model: 4 },
    },
    {
      id: "green",
      re: /sustainab|climate|recycl|reuse|second-?hand|thrift|resale|carbon|solar|energy|\bwaste|compost|\bgreen/gi,
      segment: "Eco-minded students and young households", customers: 2000000, price: 36, serve: 0.25, win: 0.04,
      names: ["LoopBack", "ReThread", "Greenline"],
      pain: "wanting to live greener without extra hassle",
      competitors: [
        comp("Resale marketplaces", "direct", ["Big audience"], ["Lots of hassle per item", "Shipping costs"]),
        comp("Thrift stores", "status_quo", ["Cheap", "Fun to browse"], ["Hit or miss"]),
        comp("Doing nothing", "status_quo", ["Zero effort"], ["Waste keeps piling up"]),
        comp("Big-brand green programs", "indirect", ["Trusted brands"], ["Feels like marketing"]),
      ],
      edge: "Local pickup that removes the hassle, with clear impact tracking so waste stops piling up",
      features: [
        feat("Pickup, not drop-off", "We come to you, so doing the right thing takes no extra trip."),
        feat("See your impact", "A simple tally of what you kept out of the landfill."),
        feat("Rewards for reuse", "Credits you can spend with local partners."),
      ],
      cta: "Join the pilot",
      scores: { problem: 5, market: 6, differentiation: 6, feasibility: 6, business_model: 4 },
    },
    {
      id: "smallbiz",
      b2b: true,
      re: /small business|\bshops?\b|\bstores?\b|boutique|salon|local business|merchant|\bb2b|\bsaas|invoice|\bcrm|inventory|freelanc|creator|agency/gi,
      segment: "Small business owners", customers: 1500000, price: 360, serve: 0.2, win: 0.03,
      names: ["ShopPilot", "Ledgerly", "Counterpart"],
      pain: "spending hours on admin instead of customers",
      competitors: [
        comp("Spreadsheets + email", "status_quo", ["Free", "Familiar"], ["Manual and slow", "Errors creep in"]),
        comp("All-in-one business suites", "direct", ["Feature-rich"], ["Complex setup", "Expensive for small teams"]),
        comp("Hiring help", "indirect", ["Flexible"], ["Costly", "Hard to find"]),
        comp("Single-purpose apps", "indirect", ["Good at one thing"], ["Data spread across tools"]),
      ],
      edge: "Set up in an afternoon, priced for small teams, and it automates the manual admin",
      features: [
        feat("Live in an afternoon", "No consultants, no training week. Connect and go."),
        feat("Automates the busywork", "Reminders, follow-ups and reports run on their own."),
        feat("Priced for small teams", "One simple plan that grows with you."),
      ],
      cta: "Book a demo",
      scores: { problem: 7, market: 7, differentiation: 5, feasibility: 7, business_model: 7 },
    },
    {
      id: "devtools",
      b2b: true,
      re: /developer|engineer|\bcode|coding|programm|\bapis?\b|devops|github|software|machine learning|\bdata\b/gi,
      segment: "Software developers at small companies", customers: 1000000, price: 180, serve: 0.25, win: 0.03,
      names: ["ShipKit", "Deployly", "StackPilot"],
      pain: "slow, repetitive work between writing code and shipping it",
      competitors: [
        comp("Open-source scripts", "status_quo", ["Free", "Flexible"], ["Maintenance burden", "No support"]),
        comp("Big platform vendors", "direct", ["Trusted", "Complete"], ["Expensive", "Slow to adopt"]),
        comp("AI coding assistants", "indirect", ["Fast", "Popular"], ["Generic, not tied to your workflow"]),
        comp("Doing it by hand", "status_quo", ["No new tools"], ["Slow and repetitive"]),
      ],
      edge: "Fits your existing workflow and removes the slow, repetitive steps, with zero maintenance",
      features: [
        feat("Works where you work", "Plugs into the tools your team already uses."),
        feat("Skip the busywork", "The repetitive steps between commit and ship, handled."),
        feat("Zero maintenance", "No scripts to babysit when things change."),
      ],
      cta: "Try it free",
      scores: { problem: 6, market: 6, differentiation: 4, feasibility: 8, business_model: 7 },
    },
    {
      id: "travel",
      re: /travel|\btrips?\b|flight|hotel|\bride|carpool|commute|\bbikes?\b|scooter|\bcars?\b|parking|transit/gi,
      segment: "Students who commute or travel home", customers: 2000000, price: 30, serve: 0.25, win: 0.04,
      names: ["RideAlong", "Roamly", "Carpoolio"],
      pain: "expensive, inconvenient trips to campus or back home",
      competitors: [
        comp("Group chats and ride boards", "status_quo", ["Free", "Familiar"], ["Unreliable", "No trust or payments built in"]),
        comp("Rideshare apps", "indirect", ["On demand"], ["Expensive for long trips"]),
        comp("Buses and trains", "indirect", ["Cheap"], ["Limited routes and times"]),
        comp("Carpool apps", "direct", ["Built for sharing"], ["Small local networks"]),
      ],
      edge: "Shared rides with verified riders, trust and payments built in, priced for long trips",
      features: [
        feat("Verified riders", "Ride with checked students and commuters, not strangers."),
        feat("Split costs automatically", "Everyone pays their share in the app."),
        feat("Rides on your schedule", "Post a trip or join one in seconds."),
      ],
      cta: "Find a ride",
      scores: { problem: 7, market: 6, differentiation: 5, feasibility: 6, business_model: 6 },
    },
    {
      id: "family",
      re: /parent|famil|\bkids?\b|child|\bbaby|toddler|daycare|babysit|nanny/gi,
      segment: "Busy parents", customers: 3000000, price: 90, serve: 0.2, win: 0.03,
      names: ["Nestly", "KinCircle", "PickupCrew"],
      pain: "juggling schedules, pickups and childcare",
      competitors: [
        comp("Family group chats", "status_quo", ["Free", "Everyone already uses them"], ["Things fall through the cracks", "No shared calendar"]),
        comp("Babysitting marketplaces", "direct", ["Big network"], ["Hard to judge trust", "Expensive"]),
        comp("Family calendar apps", "indirect", ["Shared calendar"], ["One more app to update"]),
        comp("Grandparents and friends", "status_quo", ["High trust", "Free"], ["Not always available"]),
      ],
      edge: "A shared family hub where nothing falls through the cracks, with trusted backup care",
      features: [
        feat("One shared plan", "Pickups, practices and appointments in one place."),
        feat("Trusted backup care", "A short list of people you already trust, one tap away."),
        feat("Reminders that work", "The right person gets nudged at the right time."),
      ],
      cta: "Join the waitlist",
      scores: { problem: 8, market: 6, differentiation: 5, feasibility: 7, business_model: 6 },
    },
  ];

  var GENERIC = {
    id: "generic",
    segment: "Early adopters", customers: 1000000, price: 60, serve: 0.3, win: 0.05,
    names: null,
    pain: "the problem this idea solves",
    competitors: [
      comp("Doing it by hand", "status_quo", ["Free", "Familiar"], ["Slow and manual", "Easy to get wrong"]),
      comp("Generic apps and tools", "indirect", ["Large existing audience"], ["Not built for this niche"]),
      comp("Hiring someone", "indirect", ["Expert help"], ["Expensive"]),
      comp("Early niche startups", "direct", ["Focused on the same problem"], ["Unproven", "Small networks"]),
    ],
    edge: "Purpose-built for this niche: fast, simple, and far less manual work",
    features: [
      feat("Built for you", "Designed around one group's problem, not everyone's."),
      feat("Fast to start", "Useful in the first five minutes, no setup project."),
      feat("Fair pricing", "Start free, pay when it saves you real time."),
    ],
    cta: "Join the waitlist",
    scores: { problem: 6, market: 6, differentiation: 5, feasibility: 7, business_model: 5 },
  };

  var AUDIENCES = [
    [/student|college|campus|universit/i, "College students"],
    [/parent|famil|\bmoms?\b|\bdads?\b/i, "Busy parents"],
    [/small business|shop owner|restaurant|\bstores?\b|\bcafes?\b|salon/i, "Small business owners"],
    [/developer|engineer|programmer|coder/i, "Software developers"],
    [/\bfarms?\b|farmer|grower/i, "Local farms"],
    [/senior|elderly|retire/i, "Older adults"],
    [/nurse|doctor|clinic|hospital/i, "Healthcare workers"],
    [/teacher/i, "Teachers"],
    [/athlete/i, "Student athletes"],
    [/creator|influencer|streamer/i, "Online creators"],
  ];

  var NAME_STOP = new Set([
    "app", "apps", "platform", "startup", "service", "tool", "tools", "website", "site", "help", "helps", "helping",
    "people", "make", "makes", "using", "online", "based", "like", "users", "user", "new", "way", "better",
    "easier", "find", "finds", "get", "gets", "lets", "allow", "allows", "that", "which", "where", "who",
    "for", "with", "and", "the", "their", "them", "your", "from", "into", "about", "through", "simple", "easy",
  ]);
  var NAME_SUFFIX = ["ly", "Hub", "Loop", "Lab", "Flow", "Pilot"];

  // ---------- helpers ----------

  function hash(text) {
    var h = 0x811c9dc5;
    var s = String(text).toLowerCase().replace(/\s+/g, " ").trim();
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function choose(rng, list) { return list[Math.floor(rng() * list.length)]; }
  function clampInt(n, lo, hi) { return Math.min(hi, Math.max(lo, Math.round(n))); }
  function round2sig(n) {
    if (n <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
    return Math.max(1, Math.round(n / p) * p);
  }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function lower(s) { s = String(s); return s.charAt(0).toLowerCase() + s.slice(1); }
  function clip(text, max) {
    var t = String(text).replace(/\s+/g, " ").trim();
    return t.length <= max ? t : t.slice(0, max - 1).trimEnd() + "…";
  }
  function usd(n) { return "$" + Math.round(Number(n) || 0).toLocaleString("en-US"); }
  function pct(n) { return Math.round(n * 100) + "%"; }

  function matchCount(re, text) {
    re.lastIndex = 0;
    var m = String(text).match(re);
    return m ? m.length : 0;
  }

  function pickProfile(idea) {
    var best = null;
    var bestCount = 0;
    PROFILES.forEach(function (p) {
      var n = matchCount(p.re, idea);
      if (n > bestCount) { best = p; bestCount = n; }
    });
    return best || GENERIC;
  }

  function pickAudience(idea) {
    for (var i = 0; i < AUDIENCES.length; i++) if (AUDIENCES[i][0].test(idea)) return AUDIENCES[i][1];
    return null;
  }

  function nameFromIdea(idea, rng) {
    var words = String(idea).toLowerCase().split(/[^a-z]+/).filter(function (w) {
      return w.length >= 4 && !NAME_STOP.has(w);
    });
    if (!words.length) return "Launchpad";
    var word = words.reduce(function (a, b) { return b.length > a.length ? b : a; });
    if (word.length > 4 && word.endsWith("s")) word = word.slice(0, -1);
    word = word.slice(0, 12);
    return cap(word) + choose(rng, NAME_SUFFIX);
  }

  // ---------- the plan: everything the planner will say, from the idea alone ----------

  function planFor(idea) {
    var rng = rngFrom(hash(idea));
    var profile = pickProfile(idea);
    var audience = pickAudience(idea);
    // Business-customer profiles keep their segment: the payer is the business.
    var segment = (!profile.b2b && audience) || profile.segment;
    var aud = lower(segment);

    var customers = round2sig(profile.customers * choose(rng, [0.6, 0.75, 1, 1.25, 1.5, 2]));
    var price = Math.max(1, Math.round(profile.price * choose(rng, [0.75, 1, 1, 1.25, 1.5])));
    var serve = Math.round((profile.serve + choose(rng, [-0.05, 0, 0.05])) * 100) / 100;
    var win = Math.max(0.01, Math.round((profile.win + choose(rng, [-0.01, 0, 0.01])) * 100) / 100);
    var name = profile.names ? choose(rng, profile.names) : nameFromIdea(idea, rng);
    var accent = choose(rng, ACCENTS);

    var scores = {};
    KEYS.forEach(function (k) { scores[k] = clampInt(profile.scores[k] + choose(rng, [-1, 0, 0, 1]), 2, 9); });

    // Simple, visible signals from the wording of the idea.
    var notes = Object.assign({}, profile.notes || {});
    var words = String(idea).split(/\s+/).filter(Boolean).length;
    if (audience) scores.problem = clampInt(scores.problem + 1, 2, 9);
    if (words < 6) {
      scores.problem = clampInt(scores.problem - 1, 2, 9);
      notes.problem = "The idea is still broad: name exactly who has the pain, and when.";
    }
    if (/subscri|per month|monthly|\bfees?\b|commission|\bcharge|pricing|\bpaid\b|premium/i.test(idea)) {
      scores.business_model = clampInt(scores.business_model + 1, 2, 9);
    }
    if (/\bfree\b/i.test(idea)) {
      scores.business_model = clampInt(scores.business_model - 1, 2, 9);
      notes.business_model = "A free product needs another payer, such as sponsors or a business customer.";
    }
    if (/marketplace|two-sided|\bmatch(es|ing)?\b|connects?\b.*\bwith\b/i.test(idea)) {
      scores.feasibility = clampInt(scores.feasibility - 1, 2, 9);
      notes.feasibility = "It is a two-sided market: you need both sides at once, which is hard for a small team.";
    }
    if (/\bai\b|\bagents?\b|\bgpt\b|chatbot|machine learning/i.test(idea)) {
      scores.differentiation = clampInt(scores.differentiation - 1, 2, 9);
      notes.differentiation = "AI features alone are easy to copy: the edge has to be data, workflow or distribution.";
    }

    var pain = profile.pain;
    function rationale(key) {
      if (notes[key]) return notes[key];
      var s = scores[key];
      switch (key) {
        case "problem":
          if (s >= 8) return cap(pain) + " is a frequent, felt pain for " + aud + (audience ? ", and the idea names who has it." : ".");
          if (s >= 6) return cap(pain) + " is real for " + aud + ", but how often it hurts still needs checking.";
          return "It is not yet clear that " + aud + " feel " + pain + " strongly enough to switch.";
        case "market":
          if (s >= 7) return cap(aud) + " are a large, reachable group, though the size rests on illustrative assumptions.";
          if (s >= 5) return "The segment is reachable, but the size rests on illustrative assumptions.";
          return "The reachable market looks small on these illustrative numbers.";
        case "differentiation":
          if (s >= 7) return "The edge is a clear reason to switch from today's alternatives.";
          if (s >= 5) return "The edge helps, but competitors could copy it.";
          return "Strong alternatives exist, and the edge is not clearly different yet.";
        case "feasibility":
          if (s >= 8) return "A small team can ship a first version quickly.";
          if (s >= 6) return "A first version is doable, but some parts take real work.";
          return "Hard to build well with a small team at the start.";
        default:
          if (s >= 7) return "There is a clear payer and a simple way to charge.";
          if (s >= 5) return "Willingness to pay is unproven: who pays, and how much, still needs testing.";
          return "Willingness to pay looks weak for this group, so the revenue model needs work.";
      }
    }
    var pitch = {};
    KEYS.forEach(function (k) { pitch[k] = { score: scores[k], rationale: rationale(k) }; });

    return {
      profile: profile.id,
      segment: segment,
      name: name,
      market: {
        segment: segment,
        customer_count: customers,
        annual_price_usd: price,
        serviceable_share: serve,
        obtainable_share: win,
        assumptions: [
          "Illustrative: " + customers.toLocaleString("en-US") + " reachable customers in the first region",
          "Illustrative: " + usd(price) + " per customer per year",
          "Illustrative: " + pct(serve) + " can be served at launch, " + pct(win) + " of those won in the first years",
        ],
      },
      competitors: {
        idea: clip(idea, 500),
        competitors: profile.competitors.map(function (c) {
          return { name: c.name, kind: c.kind, strengths: c.strengths.slice(), weaknesses: c.weaknesses.slice() };
        }),
        our_edge: profile.edge,
      },
      landing: {
        product_name: name,
        headline: clip(cap(idea), 110),
        subheadline: "Built for " + aud + ". Simple to start, fair for everyone, and ready for a first pilot.",
        features: profile.features.map(function (f) { return { title: f.title, body: f.body }; }),
        cta: profile.cta,
        accent_hex: accent,
      },
      pitch: pitch,
    };
  }

  // ---------- conversation helpers ----------

  function extractIdea(messages) {
    var first = messages.find(function (m) { return m.role === "user"; });
    var content = first && first.content;
    var text = typeof content === "string"
      ? content
      : ((Array.isArray(content) && content.find(function (b) { return b.type === "text"; })) || {}).text;
    text = text || "";
    var m = text.match(/Startup idea:\s*([\s\S]*)/i);
    return clip(m ? m[1] : text, 500) || "A new startup idea";
  }

  function toolResults(messages) {
    var results = [];
    messages.forEach(function (m) {
      if (m.role !== "user" || !Array.isArray(m.content)) return;
      m.content.forEach(function (b) {
        if (b.type !== "tool_result") return;
        var data = null;
        try {
          data = JSON.parse(typeof b.content === "string" ? b.content : JSON.stringify(b.content));
        } catch (e) {
          data = null;
        }
        results.push({ isError: Boolean(b.is_error), data: data });
      });
    });
    return results;
  }

  function sleep(ms, signal) {
    if (!ms) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) return reject(new Error("aborted"));
      var timer = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener("abort", function () {
          clearTimeout(timer);
          reject(new Error("aborted"));
        }, { once: true });
      }
    });
  }

  var HEADLINES = {
    A: "Verdict: strong start, so go get real customers.",
    B: "Verdict: promising, so test it before you build it.",
    C: "Verdict: interesting, but de-risk the weak spot first.",
    D: "Verdict: not yet, so sharpen the problem before you build.",
  };

  function turn(idea, step, results) {
    var plan = planFor(idea);
    var id = "mock_tool_" + (step + 1);
    var data = results.map(function (r) { return r.isError ? null : r.data; });

    switch (TOOL_ORDER[step]) {
      case "size_market":
        return {
          text: "I read the pitch rubric. First, how big could this get? I'll size the market for " + lower(plan.segment) + " with clearly labeled, illustrative assumptions.",
          call: { id: id, name: "size_market", input: plan.market },
        };
      case "scan_competitors":
        return {
          text: "Next, what do " + lower(plan.segment) + " use today instead? I'll compare " + plan.competitors.competitors.length + " alternatives.",
          call: { id: id, name: "scan_competitors", input: plan.competitors },
        };
      case "draft_landing_page": {
        var comp = data[1];
        var gap = comp && comp.white_space && comp.white_space[0];
        return {
          text: (gap ? "The gap to aim at: \"" + lower(gap) + "\". " : "") + "Let's draft a landing page for \"" + plan.name + "\" to test demand.",
          call: { id: id, name: "draft_landing_page", input: plan.landing },
        };
      }
      case "score_pitch":
        return {
          text: "Finally, I'll score the pitch against the rubric so we know the biggest risk.",
          call: { id: id, name: "score_pitch", input: plan.pitch },
        };
      default: {
        var market = data[0];
        var compData = data[1];
        var page = data[2];
        var score = data[3];
        var headline = HEADLINES[(score && score.grade) || "B"] || HEADLINES.B;
        var lines = ["**" + headline + "**", ""];
        if (market) lines.push("- **Market:** SOM of " + usd(market.som_usd) + " per year on illustrative assumptions (TAM " + usd(market.tam_usd) + ").");
        if (compData) {
          var gaps = (compData.white_space || []).slice(0, 2).map(lower).join("; ") || "coordination";
          lines.push("- **Competition:** " + ((compData.competitors && compData.competitors.length) || 0) + " alternatives; gaps we can fill: " + gaps + ".");
        }
        if (page) lines.push("- **Landing page:** drafted for " + plan.name + " (" + page.word_count + " words), ready for a waitlist test.");
        if (score) lines.push("- **Pitch score:** " + score.total + "/100, grade " + score.grade + ". Top risk: " + score.top_risk);
        lines.push("", score ? "Next step: " + score.next_step : "Next step: talk to ten potential customers this week.");
        lines.push("", "The numbers are illustrative assumptions from a scripted planner, not market data.");
        return { text: lines.join("\n"), call: null };
      }
    }
  }

  function createMockPlanner(opts) {
    opts = opts || {};
    var latency = Math.max(0, Number(opts.latencyMs) || 0);
    return {
      name: opts.name || "mock",
      model: opts.model || "scripted-demo",
      ready: true,
      reason: null,
      chat: async function (req) {
        var messages = req.messages;
        await sleep(latency, req.signal);
        var results = toolResults(messages);
        var out = turn(extractIdea(messages), results.length, results);
        return out.call
          ? { text: out.text, toolCalls: [out.call], stopReason: "tool_use" }
          : { text: out.text, toolCalls: [], stopReason: "end_turn" };
      },
    };
  }

  return {
    TOOL_ORDER: TOOL_ORDER,
    planFor: planFor,
    createMockPlanner: createMockPlanner,
  };
});
