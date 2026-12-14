/* global window */
window.PROGRAM_DATA = {
  schemaVersion: 1,
  meta: {
    appName: "LeanBuild 6W",
    shortName: "LeanBuild",
    subtitle: "6-Week Upper / Lower Lean Hypertrophy",
    repoName: "liftlog",
    primaryGoal: "HYPERTROPHY",
    experienceLevel: "INTERMEDIATE",
    goalDirection: "GAIN",
    targetRatePctBwPerWeek: 0.3,
    bodyweight: 58,
    unitSystem: "METRIC",
    weightUnit: "kg",
    sessionTargetMinutes: 60,
    sessionCapMinutes: 70,
    sessionPacing: {
      warnAtPct: 0.85,
      targetMinutes: 60,
      capMinutes: 70
    },
    backupReminderDays: 7,
    nonMedicalNotice:
      "General fitness and nutrition information only — not medical advice. Consult a qualified healthcare professional before changing your training or diet, especially if you have a medical condition or injury.",
    legendTerms: [
      {
        term: "RIR",
        label: "RIR (Reps in Reserve)",
        text: "How many clean reps you could still perform before reaching failure."
      },
      {
        term: "Speed",
        label: "Speed",
        text: "Plain-English seconds for lowering/stretching, pausing, and lifting/pulling."
      },
      {
        term: "Superset",
        label: "Superset (6A + 6B)",
        text: "Alternate two exercises on the same cable station with short rests between them."
      }
    ],
    resolvedAutos: [
      { key: "TARGET_RATE_PCT_BW_PER_WEEK", value: "+0.30%/wk (~0.17 kg/wk)", reason: "Intermediate lean-gain heuristic (~0.2-0.35%/wk) to fuel growth without excess fat." },
      { key: "SPLIT_PREFERENCE", value: "4-Day Upper / Lower", reason: "Hits every muscle 2x/week inside ~55-56 min/session with balanced recovery." },
      { key: "PRIORITY_MUSCLES", value: "Balanced full-body", reason: "Even volume distribution across upper, lower, calves, and abs." },
      { key: "MESOCYCLE_WEEKS", value: "6 weeks (5 build/push + 1 deload)", reason: "Runway for 2-3 double-progression bumps before resetting accumulated fatigue." },
      { key: "DELOAD_POLICY", value: "Scheduled Week 6 (+ early autoregulated option)", reason: "2 sets/lift, 85% Week 5 weight, 3-4 RIR; trigger early if 2+ primaries regress with fatigue." },
      { key: "ACTIVITY_LEVEL", value: "1.45x BMR", reason: "Accounts for 4x/week hypertrophy lifting, ~3.5 km training-day walking, and office work." },
      { key: "TRACK_BODYWEIGHT", value: "YES (Daily)", reason: "Daily scale entries create reliable weekly averages for a slow ~0.17 kg/wk target." },
      { key: "EQUIPMENT_DEFAULTS", value: "Standard Metric", reason: "Bars 20/15/10/0 kg; plates 1.25-25 kg; DB step 2 kg to 10 kg then 2.5 kg; stack 5 kg." },
      { key: "APP_NAME / SHORT", value: "LeanBuild 6W / LeanBuild", reason: "Derived from the 6-week lean hypertrophy block; short name is 9 characters." }
    ]
  },

  equipment: {
    bars: [
      { id: "barbell", label: "Barbell", weight: 20 },
      { id: "smith", label: "Smith Machine", weight: 15 },
      { id: "ez", label: "EZ Curl Bar", weight: 10 },
      { id: "machine", label: "Machine / Sled", weight: 0 }
    ],
    plates: [1.25, 2.5, 5, 10, 15, 20, 25],
    dumbbellStepLow: 2,
    dumbbellStepLowMax: 10,
    dumbbellStepHigh: 2.5,
    machineStackStep: 5
  },

  warmup: {
    title: "Warm-Up Ramp (Day's First Lift)",
    note: "Your 1.5 km morning walk handles general warm-up. Ramp up on today's first lift based on your working weight:",
    steps: [
      { label: "Ramp 1", pct: 0.5, reps: "8", restSec: 60 },
      { label: "Ramp 2", pct: 0.7, reps: "5", restSec: 60 },
      { label: "Ramp 3", pct: 0.85, reps: "2-3", restSec: 90 }
    ]
  },

  cycleMeta: {
    earlyDeloadNote:
      "Autoregulated option: run Week 6 one week early if 2+ primary lifts regress alongside persistent joint aches or poor sleep."
  },

  cycle: [
    {
      id: "w1",
      number: 1,
      label: "Week 1",
      shortLabel: "W1",
      type: "build",
      typeLabel: "Build",
      rirPhase: "early",
      setMultiplier: 1.0,
      fixedSets: null,
      loadMultiplier: 1.0,
      rirOverride: null,
      note: "Build week: dial in accurate starting weights at 2 RIR (1-2 RIR on isolations)."
    },
    {
      id: "w2",
      number: 2,
      label: "Week 2",
      shortLabel: "W2",
      type: "build",
      typeLabel: "Build",
      rirPhase: "early",
      setMultiplier: 1.0,
      fixedSets: null,
      loadMultiplier: 1.0,
      rirOverride: null,
      note: "Build week: keep tempo crisp and add 1-2 clean reps where available."
    },
    {
      id: "w3",
      number: 3,
      label: "Week 3",
      shortLabel: "W3",
      type: "push",
      typeLabel: "Push",
      rirPhase: "push",
      setMultiplier: 1.0,
      fixedSets: null,
      loadMultiplier: 1.0,
      rirOverride: null,
      note: "Push week: move to 1 RIR across working sets and chase top-of-range weight bumps."
    },
    {
      id: "w4",
      number: 4,
      label: "Week 4",
      shortLabel: "W4",
      type: "push",
      typeLabel: "Push",
      rirPhase: "push",
      setMultiplier: 1.0,
      fixedSets: null,
      loadMultiplier: 1.0,
      rirOverride: null,
      note: "Push week: maintain 1 RIR and strict lowering speed while adding reps or load."
    },
    {
      id: "w5",
      number: 5,
      label: "Week 5",
      shortLabel: "W5",
      type: "peak",
      typeLabel: "Peak Push",
      rirPhase: "push",
      setMultiplier: 1.0,
      fixedSets: null,
      loadMultiplier: 1.0,
      rirOverride: null,
      note: "Final hard week before deload: 1 RIR (last set of isolations may touch 0-1 RIR with strict form)."
    },
    {
      id: "w6",
      number: 6,
      label: "Week 6",
      shortLabel: "W6",
      type: "deload",
      typeLabel: "Deload",
      rirPhase: "deload",
      setMultiplier: 0.5,
      fixedSets: 2,
      loadMultiplier: 0.85,
      rirOverride: "3-4",
      note: "Scheduled deload: 2 sets per lift at ~85% of Week 5 weight (rounded to loadable weight), 3-4 RIR."
    }
  ],

  progression: {
    double_standard: {
      label: "Double Progression",
      straightWeightAutoFill: true,
      requireAllSetsAtMax: true,
      extraRepsSet1ForBump: 0,
      midSessionBumpExcessReps: 2,
      stallWeeksThreshold: 2,
      stallResetPct: 0.075,
      bumpTemplate: "All sets hit {max}+ reps — add +{step} {unit} (to {nextWeight} {unit}) next week.",
      midSessionBumpTemplate: "Set 1 beat the ceiling by {excess}+ reps — bump +{step} {unit} (to {nextWeight} {unit}) on Set 2.",
      missFloorTemplate: "Below the {min}-rep floor — repeat {weight} {unit} next week with clean form.",
      holdTemplate: "Hold {weight} {unit} and build all working sets to {max} reps.",
      stallTemplate: "No progress for {stallWeeks} straight weeks — drop ~5-10% (to {resetWeight} {unit}) for 1 session or rotate to Backup next block."
    },
    double_large_jump: {
      label: "Extended Double Progression (Large Step)",
      straightWeightAutoFill: true,
      requireAllSetsAtMax: true,
      extraRepsSet1ForBump: 2,
      midSessionBumpExcessReps: 3,
      stallWeeksThreshold: 2,
      stallResetPct: 0.075,
      bumpTemplate: "Set 1 hit {set1Target}+ and all sets hit {max}+ — add +{step} {unit} (to {nextWeight} {unit}) next week.",
      midSessionBumpTemplate: "Set 1 exceeded the extended target — bump +{step} {unit} (to {nextWeight} {unit}) on Set 2 if form stays strict.",
      missFloorTemplate: "Below the {min}-rep floor — stay at {weight} {unit} next week until all sets reach {min}+.",
      holdTemplate: "Large jump lift: aim for {set1Target} reps on Set 1 and {max} on later sets before adding +{step} {unit}.",
      stallTemplate: "No progress for {stallWeeks} straight weeks — drop ~5-10% (to {resetWeight} {unit}) for 1 session or switch to Backup next block."
    }
  },

  schedule: [
    {
      id: "upper_a",
      label: "Upper A",
      suggestedDay: "Mon",
      focus: "Chest, Back, Side Delts, Arms",
      estimatedMinutes: 55.5,
      exerciseIds: [
        "ua_chest_press",
        "ua_lat_pulldown",
        "ua_incline_db",
        "ua_cs_row",
        "ua_db_lat_raise",
        "ua_oh_tri_ext",
        "ua_hammer_curl"
      ]
    },
    {
      id: "lower_a",
      label: "Lower A",
      suggestedDay: "Tue",
      focus: "Quad-Biased, Hamstrings, Calves, Abs",
      estimatedMinutes: 55.3,
      exerciseIds: [
        "la_leg_press",
        "la_seated_leg_curl",
        "la_bss",
        "la_leg_ext",
        "la_standing_calf",
        "la_cable_crunch"
      ]
    },
    {
      id: "upper_b",
      label: "Upper B",
      suggestedDay: "Thu",
      focus: "Shoulders, Back, Chest Stretch, Arms",
      estimatedMinutes: 56.0,
      exerciseIds: [
        "ub_db_ohp",
        "ub_cable_row",
        "ub_pec_deck",
        "ub_rev_pec_deck",
        "ub_cable_lat_raise",
        "ub_tri_pushdown",
        "ub_cable_curl"
      ]
    },
    {
      id: "lower_b",
      label: "Lower B",
      suggestedDay: "Fri",
      focus: "Posterior Chain, Quads, Calves, Abs",
      estimatedMinutes: 55.1,
      exerciseIds: [
        "lb_db_rdl",
        "lb_smith_squat",
        "lb_lying_leg_curl",
        "lb_hip_thrust",
        "lb_seated_calf",
        "lb_knee_raise"
      ]
    }
  ],

  exercises: {
    ua_chest_press: {
      id: "ua_chest_press",
      orderLabel: "1",
      supersetGroup: null,
      sets: 3,
      repMin: 6,
      repMax: 10,
      repUnit: "reps",
      restSec: 120,
      restLabel: "120s",
      rir: { early: "2", push: "1" },
      muscles: ["Chest", "Triceps", "Front Delts"],
      progressionRule: "double_standard",
      primary: {
        name: "Seated Machine Chest Press",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s back to chest / 1s pause / 1s press",
        cues: [
          "Set seat so handles align with mid-to-lower chest.",
          "Keep shoulder blades pinched into the pad and chest lifted.",
          "Pause briefly in the stretched position without bouncing."
        ]
      },
      backup: {
        name: "Flat Dumbbell Bench Press",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower to chest / 1s pause / 1s press",
        cues: [
          "Keep elbows tucked ~45 degrees from torso.",
          "Plant feet firmly and lower dumbbells to a full chest stretch.",
          "Press smoothly without clanking dumbbells at the top."
        ]
      }
    },
    ua_lat_pulldown: {
      id: "ua_lat_pulldown",
      orderLabel: "2",
      supersetGroup: null,
      sets: 4,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 120,
      restLabel: "120s",
      rir: { early: "2", push: "1" },
      muscles: ["Lats", "Upper Back", "Biceps"],
      progressionRule: "double_standard",
      primary: {
        name: "Neutral-Grip Lat Pulldown",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull down / 0.5s squeeze / 3s return up",
        cues: [
          "Lock thighs snugly under the pad with a slight torso lean back.",
          "Drive elbows down toward your hips, not straight behind you.",
          "Let shoulders elevate smoothly at the top for a full lat stretch."
        ]
      },
      backup: {
        name: "Assisted or Bodyweight Pull-Up",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull up / 0.5s pause / 3s lower slowly",
        cues: [
          "Use shoulder-width neutral or overhand grip.",
          "Pull chest toward bar while keeping ribs stacked.",
          "Control the full 3-second lowering into a dead-hang stretch."
        ]
      }
    },
    ua_incline_db: {
      id: "ua_incline_db",
      orderLabel: "3",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 105,
      restLabel: "105s",
      rir: { early: "2", push: "1" },
      muscles: ["Upper Chest", "Front Delts", "Triceps"],
      progressionRule: "double_standard",
      primary: {
        name: "Incline Dumbbell Press, 30°",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower / 1s pause at chest / 1s press",
        cues: [
          "Set bench to a low 30-degree incline (second notch on most benches).",
          "Lower dumbbells slightly outside shoulders with forearms vertical.",
          "Pause 1 second in the deep stretch before driving up."
        ]
      },
      backup: {
        name: "Incline Smith Machine Press",
        equipmentType: "smith",
        barId: "smith",
        speed: "3s lower to upper chest / 1s pause / 1s press",
        cues: [
          "Position bench so bar touches upper chest just below collarbones.",
          "Keep wrists stacked directly over elbows.",
          "Log total weight (bar + plates)."
        ]
      }
    },
    ua_cs_row: {
      id: "ua_cs_row",
      orderLabel: "4",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 105,
      restLabel: "105s",
      rir: { early: "2", push: "1" },
      muscles: ["Upper Back", "Lats", "Rear Delts"],
      progressionRule: "double_standard",
      primary: {
        name: "Chest-Supported Machine Row",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull back / 0.5s squeeze / 3s return forward",
        cues: [
          "Keep chest glued to the pad throughout every rep.",
          "Allow shoulder blades to glide forward on the return for a full stretch.",
          "Pull elbows back and squeeze shoulder blades together."
        ]
      },
      backup: {
        name: "Chest-Supported Dumbbell Row",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "1s pull elbows back / 0.5s squeeze / 3s lower",
        cues: [
          "Lie prone on a 30-degree incline bench with feet braced.",
          "Row dumbbells back toward hips without shrugging traps.",
          "Control the 3-second lowering to a full hang."
        ]
      }
    },
    ua_db_lat_raise: {
      id: "ua_db_lat_raise",
      orderLabel: "5",
      supersetGroup: null,
      sets: 3,
      repMin: 12,
      repMax: 16,
      repUnit: "reps",
      restSec: 75,
      restLabel: "75s",
      rir: { early: "1", push: "1" },
      muscles: ["Side Delts"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Dumbbell Lateral Raise",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "1s lift out / 0s / 2s lower slowly",
        cues: [
          "Raise arms ~20-30 degrees forward of your sides (scapular plane).",
          "Lead with elbows and stop around shoulder height.",
          "Avoid swinging your torso; lower under full control."
        ]
      },
      backup: {
        name: "Single-Arm Cable Lateral Raise",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s lift out / 0s / 2s lower slowly",
        cues: [
          "Set pulley at wrist/hip height for peak tension at the bottom.",
          "Brace free hand on the rack and sweep arm out smoothly.",
          "Switch arms with minimal pause."
        ]
      }
    },
    ua_oh_tri_ext: {
      id: "ua_oh_tri_ext",
      orderLabel: "6A",
      supersetGroup: "Superset 6A + 6B (Same Cable Stack)",
      sets: 3,
      repMin: 10,
      repMax: 14,
      repUnit: "reps",
      restSec: 30,
      restLabel: "30s -> 6B",
      rir: { early: "1", push: "1" },
      muscles: ["Triceps"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Overhead Cable Rope Triceps Ext.",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s bend back / 0.5s stretch / 1s extend",
        cues: [
          "Face away from pulley, lean forward slightly, elbows locked in place.",
          "Let forearms fold fully behind head for a deep long-head stretch.",
          "Extend smoothly to full elbow lock without flaring ribs."
        ]
      },
      backup: {
        name: "DB Overhead Triceps Extension",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower behind head / 0.5s stretch / 1s extend up",
        cues: [
          "Hold one dumbbell with both hands (or single-arm seated).",
          "Keep upper arms angled slightly back and stationary.",
          "Control the stretch behind your head before extending."
        ]
      }
    },
    ua_hammer_curl: {
      id: "ua_hammer_curl",
      orderLabel: "6B",
      supersetGroup: "Superset 6A + 6B (Same Cable Stack)",
      sets: 3,
      repMin: 10,
      repMax: 14,
      repUnit: "reps",
      restSec: 60,
      restLabel: "60s -> 6A",
      rir: { early: "1", push: "1" },
      muscles: ["Biceps", "Brachialis", "Forearms"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Cable Rope Hammer Curl",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s curl up / 0s / 3s lower slowly",
        cues: [
          "Same rope, low pulley — keep thumbs facing up throughout.",
          "Pin elbows near your ribs; no lower-back sway.",
          "Lower all the way down to straight arms for 3 seconds."
        ]
      },
      backup: {
        name: "Dumbbell Hammer Curl",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "1s curl up / 0s / 3s lower slowly",
        cues: [
          "Neutral palms-in grip; curl smoothly without swinging.",
          "Keep shoulders down and back.",
          "Control the full 3-second descent."
        ]
      }
    },

    la_leg_press: {
      id: "la_leg_press",
      orderLabel: "1",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 150,
      restLabel: "150s",
      rir: { early: "2", push: "1" },
      muscles: ["Quads", "Glutes"],
      progressionRule: "double_standard",
      primary: {
        name: "45° Leg Press",
        equipmentType: "plate_loaded",
        barId: "machine",
        loadStepOverride: 5,
        speed: "3s lower sled / 1s pause / 1s press up",
        cues: [
          "Place feet low-to-mid on the sled, shoulder width, to bias quads.",
          "Lower as deep as possible while keeping lower back flat on the pad.",
          "Drive through mid-foot and avoid snapping knees hard at lockout."
        ]
      },
      backup: {
        name: "Smith Machine Squat (Heels Elevated)",
        equipmentType: "smith",
        barId: "smith",
        speed: "3s lower / 1s pause / 1s stand up",
        cues: [
          "Place heels on small 2.5 kg plates, feet slightly in front of bar.",
          "Descend upright with knees tracking over toes.",
          "Log total weight (Smith bar + plates)."
        ]
      }
    },
    la_seated_leg_curl: {
      id: "la_seated_leg_curl",
      orderLabel: "2",
      supersetGroup: null,
      sets: 3,
      repMin: 10,
      repMax: 14,
      repUnit: "reps",
      restSec: 105,
      restLabel: "105s",
      rir: { early: "1-2", push: "1" },
      muscles: ["Hamstrings"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Seated Leg Curl",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull pad down / 0.5s squeeze / 3s let pad rise slowly",
        cues: [
          "Clamp thigh pad firmly to prevent hips from lifting.",
          "Start with legs nearly straight for maximum hamstring stretch.",
          "Pull heel down under seat, squeeze briefly, then resist the rise for 3s."
        ]
      },
      backup: {
        name: "Lying Leg Curl",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s curl pad up / 0.5s squeeze / 3s lower pad slowly",
        cues: [
          "Keep hips pressed flat into the bench — do not arch lower back.",
          "Curl smoothly toward glutes and lower slowly to full extension."
        ]
      }
    },
    la_bss: {
      id: "la_bss",
      orderLabel: "3",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps/leg",
      restSec: 90,
      restLabel: "45s/leg, 90s/rd",
      rir: { early: "2", push: "1" },
      muscles: ["Quads", "Glutes"],
      progressionRule: "double_standard",
      primary: {
        name: "Dumbbell Bulgarian Split Squat",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower back knee / 0.5s pause / 1s drive up",
        cues: [
          "Rest rear laces on bench; keep ~80% of weight on front leg.",
          "Slight forward torso lean for glute/quad balance; knee tracks over toes.",
          "Start with weaker leg first and match reps on the stronger leg."
        ]
      },
      backup: {
        name: "Dumbbell Walking Lunge",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "2s lower back knee / 0.5s / 1s step through",
        cues: [
          "Take controlled mid-length strides keeping torso tall.",
          "Touch back knee softly near floor and push through front foot."
        ]
      }
    },
    la_leg_ext: {
      id: "la_leg_ext",
      orderLabel: "4",
      supersetGroup: null,
      sets: 3,
      repMin: 10,
      repMax: 15,
      repUnit: "reps",
      restSec: 90,
      restLabel: "90s",
      rir: { early: "1", push: "1" },
      muscles: ["Quads"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Leg Extension Machine",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s extend up / 1s squeeze / 3s lower slowly",
        cues: [
          "Align knee joint with the machine pivot axis.",
          "Grip handles tightly to anchor hips in the seat.",
          "Hold a full 1-second squeeze at top, then lower slowly."
        ]
      },
      backup: {
        name: "Heel-Elevated DB Goblet Squat",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower / 1s pause / 1s stand up",
        cues: [
          "Elevate heels on small plates and hold dumbbell tight to chest.",
          "Drop hips deep between heels with upright torso."
        ]
      }
    },
    la_standing_calf: {
      id: "la_standing_calf",
      orderLabel: "5",
      supersetGroup: null,
      sets: 4,
      repMin: 10,
      repMax: 15,
      repUnit: "reps",
      restSec: 75,
      restLabel: "75s",
      rir: { early: "1", push: "1" },
      muscles: ["Calves"],
      progressionRule: "double_standard",
      primary: {
        name: "Standing Calf Raise",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s lower heels / 1s deep stretch / 1s rise",
        cues: [
          "Keep knees straight (not hyperextended) throughout.",
          "Pause a full 1 second at the very bottom — no bouncing.",
          "Push up smoothly through the balls of your feet."
        ]
      },
      backup: {
        name: "Leg Press Calf Press",
        equipmentType: "plate_loaded",
        barId: "machine",
        loadStepOverride: 5,
        speed: "3s let toes come back / 1s deep stretch / 1s press toes",
        cues: [
          "Place balls of feet at the bottom edge of sled with safety catches set.",
          "Pause 1 second in the full ankle stretch before pressing."
        ]
      }
    },
    la_cable_crunch: {
      id: "la_cable_crunch",
      orderLabel: "6",
      supersetGroup: null,
      sets: 3,
      repMin: 10,
      repMax: 15,
      repUnit: "reps",
      restSec: 75,
      restLabel: "75s",
      rir: { early: "1", push: "1" },
      muscles: ["Abs"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Kneeling Rope Cable Crunch",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s crunch ribs to hips / 0.5s / 3s uncurl slowly",
        cues: [
          "Hold rope ends near temples and keep hips fixed in space.",
          "Round your upper spine downward (ribs toward pelvis) — don't just bow at the hips.",
          "Uncurl slowly for 3 seconds to stretch the abs."
        ]
      },
      backup: {
        name: "Captain's Chair Knee Raise",
        equipmentType: "bodyweight",
        barId: "machine",
        loadStepOverride: 2,
        speed: "1s curl pelvis up / 0.5s / 3s lower slowly",
        cues: [
          "Curl your tailbone/pelvis upward at the top, not just your thighs.",
          "Control the lowering without swinging."
        ]
      }
    },

    ub_db_ohp: {
      id: "ub_db_ohp",
      orderLabel: "1",
      supersetGroup: null,
      sets: 3,
      repMin: 6,
      repMax: 10,
      repUnit: "reps",
      restSec: 120,
      restLabel: "120s",
      rir: { early: "2", push: "1" },
      muscles: ["Front Delts", "Side Delts", "Triceps"],
      progressionRule: "double_standard",
      primary: {
        name: "Seated Dumbbell Shoulder Press, 75°",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower / 0.5s pause / 1s press up",
        cues: [
          "Set bench one notch below vertical (~75 degrees) for comfortable shoulder path.",
          "Keep elbows ~30 degrees in front of torso, not flared straight out.",
          "Lower to ear/shoulder level and press smoothly overhead."
        ]
      },
      backup: {
        name: "Seated Machine Shoulder Press",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s lower / 0.5s pause / 1s press up",
        cues: [
          "Set seat so handles start near chin/shoulder height.",
          "Keep upper back firmly against the pad as you press."
        ]
      }
    },
    ub_cable_row: {
      id: "ub_cable_row",
      orderLabel: "2",
      supersetGroup: null,
      sets: 4,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 120,
      restLabel: "120s",
      rir: { early: "2", push: "1" },
      muscles: ["Lats", "Upper Back", "Biceps"],
      progressionRule: "double_standard",
      primary: {
        name: "Seated Cable Row, Neutral Grip",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull to lower ribs / 0.5s / 3s reach forward",
        cues: [
          "Sit tall with soft knees and minimal lower-back rock.",
          "Pull handle toward lower ribs/navel keeping elbows close.",
          "Reach shoulders forward smoothly on the 3-second return."
        ]
      },
      backup: {
        name: "Single-Arm Dumbbell Row",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "1s pull toward hip / 0.5s / 3s lower slowly",
        cues: [
          "Brace hand on bench or rack with flat back.",
          "Sweep dumbbell back toward your hip pocket, not straight up to chest."
        ]
      }
    },
    ub_pec_deck: {
      id: "ub_pec_deck",
      orderLabel: "3",
      supersetGroup: null,
      sets: 4,
      repMin: 10,
      repMax: 15,
      repUnit: "reps",
      restSec: 90,
      restLabel: "90s",
      rir: { early: "1", push: "1" },
      muscles: ["Chest"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Pec Deck Machine Fly",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s open into stretch / 1s pause / 1s squeeze",
        cues: [
          "Keep chest proud and shoulders down away from ears.",
          "Maintain a slight fixed bend in elbows and open to a comfortable deep stretch.",
          "Bring inner elbows together smoothly and squeeze chest."
        ]
      },
      backup: {
        name: "Seated Cable Chest Fly",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s open arms wide / 1s stretch / 1s bring together",
        cues: [
          "Set pulleys at chest height with bench centered between columns.",
          "Arc arms wide to a full stretch, then sweep together in front of chest."
        ]
      }
    },
    ub_rev_pec_deck: {
      id: "ub_rev_pec_deck",
      orderLabel: "4",
      supersetGroup: null,
      sets: 3,
      repMin: 12,
      repMax: 16,
      repUnit: "reps",
      restSec: 75,
      restLabel: "75s",
      rir: { early: "1", push: "1" },
      muscles: ["Rear Delts", "Upper Back"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Reverse Pec Deck Fly",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s sweep back / 0.5s squeeze / 3s return slowly",
        cues: [
          "Use neutral (palms-in) handles if available and keep shoulders depressed.",
          "Think about pushing handles outward in a wide arc, not pinching traps hard.",
          "Control the 3-second return without letting the stack slam."
        ]
      },
      backup: {
        name: "Cable Rope Face Pull",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull to forehead / 0.5s squeeze / 3s return",
        cues: [
          "Set pulley at upper-chest to eye height and step back for tension.",
          "Pull rope apart toward forehead with knuckles rotating back."
        ]
      }
    },
    ub_cable_lat_raise: {
      id: "ub_cable_lat_raise",
      orderLabel: "5",
      supersetGroup: null,
      sets: 3,
      repMin: 12,
      repMax: 15,
      repUnit: "reps/arm",
      restSec: 45,
      restLabel: "45s/rd",
      rir: { early: "1", push: "1" },
      muscles: ["Side Delts"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Single-Arm Cable Lateral Raise",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s lift out / 0s / 2s lower slowly",
        cues: [
          "Set pulley at hip/wrist height so cable pulls across your body at the bottom.",
          "Sweep arm out to shoulder height in the scapular plane.",
          "Do weaker arm first, immediately switch to other arm, then rest 45s."
        ]
      },
      backup: {
        name: "Dumbbell Lateral Raise",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "1s lift out / 0s / 2s lower slowly",
        cues: [
          "Lift slightly forward of your sides, leading with elbows.",
          "Control the descent with zero torso heave."
        ]
      }
    },
    ub_tri_pushdown: {
      id: "ub_tri_pushdown",
      orderLabel: "6A",
      supersetGroup: "Superset 6A + 6B (Same Cable Column)",
      sets: 3,
      repMin: 10,
      repMax: 14,
      repUnit: "reps",
      restSec: 30,
      restLabel: "30s -> 6B",
      rir: { early: "1", push: "1" },
      muscles: ["Triceps"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Cable Triceps Pushdown, Bar",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s push down / 0.5s lock / 3s let bar rise slowly",
        cues: [
          "Pin elbows softly to your sides with a slight torso lean.",
          "Push down to full elbow extension and let bar rise past 90 degrees slowly."
        ]
      },
      backup: {
        name: "Dumbbell Skullcrusher",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s lower past temples / 0.5s stretch / 1s extend up",
        cues: [
          "Angle upper arms slightly back behind vertical to keep tension at the top.",
          "Lower dumbbells under control past your temples, then extend."
        ]
      }
    },
    ub_cable_curl: {
      id: "ub_cable_curl",
      orderLabel: "6B",
      supersetGroup: "Superset 6A + 6B (Same Cable Column)",
      sets: 3,
      repMin: 10,
      repMax: 14,
      repUnit: "reps",
      restSec: 60,
      restLabel: "60s -> 6A",
      rir: { early: "1", push: "1" },
      muscles: ["Biceps"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Standing Cable Bicep Curl, Bar",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s curl up / 0s / 3s lower slowly",
        cues: [
          "Slide the same cable carriage to the bottom pin with the same bar.",
          "Keep elbows anchored beside ribs and shoulders still.",
          "Control the 3-second lowering to full arm extension."
        ]
      },
      backup: {
        name: "EZ-Bar Standing Curl",
        equipmentType: "ez",
        barId: "ez",
        speed: "1s curl up / 0s / 3s lower slowly",
        cues: [
          "Grip the angled inner or outer camber comfortably on wrists.",
          "Log total weight (EZ bar + plates)."
        ]
      }
    },

    lb_db_rdl: {
      id: "lb_db_rdl",
      orderLabel: "1",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 150,
      restLabel: "150s",
      rir: { early: "2", push: "1" },
      muscles: ["Hamstrings", "Glutes", "Erectors"],
      progressionRule: "double_standard",
      primary: {
        name: "Dumbbell Romanian Deadlift",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "3s hinge hips back / 0.5s stretch / 1s stand tall",
        cues: [
          "Keep dumbbells skimming thighs/shins with a soft, fixed knee bend.",
          "Push hips straight back until hamstrings reach a deep stretch (mid-shin).",
          "Drive hips forward to stand tall without hyperextending lower back."
        ]
      },
      backup: {
        name: "Smith Machine or Barbell RDL",
        equipmentType: "smith",
        barId: "smith",
        speed: "3s hinge hips back / 0.5s stretch / 1s stand tall",
        cues: [
          "Keep bar tight against legs, lats engaged, spine neutral.",
          "Log total weight (bar + plates). Use straps if grip limits hamstrings."
        ]
      }
    },
    lb_smith_squat: {
      id: "lb_smith_squat",
      orderLabel: "2",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 150,
      restLabel: "150s",
      rir: { early: "2", push: "1" },
      muscles: ["Quads", "Glutes"],
      progressionRule: "double_standard",
      primary: {
        name: "Smith Machine Squat",
        equipmentType: "smith",
        barId: "smith",
        speed: "3s lower / 1s pause at bottom / 1s stand",
        cues: [
          "Place feet slightly forward of the bar, shoulder-width, toes slightly out.",
          "Brace core, descend deep with control, and pause 1 second at the bottom.",
          "Log total weight (Smith bar + plates)."
        ]
      },
      backup: {
        name: "45° Leg Press or Barbell Squat",
        equipmentType: "plate_loaded",
        barId: "machine",
        loadStepOverride: 5,
        speed: "3s lower / 1s pause / 1s drive up",
        cues: [
          "Keep spine neutral / lower back flat on pad and hit consistent depth."
        ]
      }
    },
    lb_lying_leg_curl: {
      id: "lb_lying_leg_curl",
      orderLabel: "3",
      supersetGroup: null,
      sets: 3,
      repMin: 10,
      repMax: 14,
      repUnit: "reps",
      restSec: 105,
      restLabel: "105s",
      rir: { early: "1", push: "1" },
      muscles: ["Hamstrings"],
      progressionRule: "double_large_jump",
      primary: {
        name: "Lying Leg Curl",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s curl pad up / 0.5s squeeze / 3s lower pad slowly",
        cues: [
          "Press pelvis firmly into the pad so your hips do not lift off.",
          "Curl smoothly up toward glutes, squeeze, then lower slowly for 3 seconds."
        ]
      },
      backup: {
        name: "Seated Leg Curl",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s pull pad down / 0.5s squeeze / 3s let pad rise slowly",
        cues: [
          "Lock thigh pad tight and pull heels down under the seat with controlled 3s return."
        ]
      }
    },
    lb_hip_thrust: {
      id: "lb_hip_thrust",
      orderLabel: "4",
      supersetGroup: null,
      sets: 3,
      repMin: 8,
      repMax: 12,
      repUnit: "reps",
      restSec: 105,
      restLabel: "105s",
      rir: { early: "1-2", push: "1" },
      muscles: ["Glutes", "Hamstrings"],
      progressionRule: "double_standard",
      primary: {
        name: "Machine Hip Thrust",
        equipmentType: "plate_loaded",
        barId: "machine",
        loadStepOverride: 5,
        speed: "1s drive hips up / 1s squeeze / 3s lower slowly",
        cues: [
          "Set feet so shins are vertical at top lockout.",
          "Keep chin gently tucked and ribs down — extend from hips, not lower back.",
          "Hold a full 1-second glute squeeze at the top."
        ]
      },
      backup: {
        name: "Dumbbell Hip Thrust on Bench",
        equipmentType: "dumbbell",
        barId: "machine",
        speed: "1s drive hips up / 1s squeeze / 3s lower slowly",
        cues: [
          "Rest shoulder blades on a stable bench with a heavy dumbbell cushioned across hips.",
          "Drive through heels and pause 1 second at full hip extension."
        ]
      }
    },
    lb_seated_calf: {
      id: "lb_seated_calf",
      orderLabel: "5",
      supersetGroup: null,
      sets: 4,
      repMin: 12,
      repMax: 16,
      repUnit: "reps",
      restSec: 75,
      restLabel: "75s",
      rir: { early: "1", push: "1" },
      muscles: ["Calves (Soleus)"],
      progressionRule: "double_standard",
      primary: {
        name: "Seated Calf Raise",
        equipmentType: "plate_loaded",
        barId: "machine",
        loadStepOverride: 2.5,
        speed: "3s lower heels / 1s deep stretch / 1s press up",
        cues: [
          "Lower heels slowly into a deep 1-second pause at the bottom.",
          "Press up fully without bouncing out of the stretch."
        ]
      },
      backup: {
        name: "Standing Calf Raise",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "3s lower heels / 1s deep stretch / 1s rise",
        cues: [
          "Straight legs, full 1-second bottom stretch, controlled top squeeze."
        ]
      }
    },
    lb_knee_raise: {
      id: "lb_knee_raise",
      orderLabel: "6",
      supersetGroup: null,
      sets: 3,
      repMin: 10,
      repMax: 15,
      repUnit: "reps",
      restSec: 75,
      restLabel: "75s",
      rir: { early: "1", push: "1" },
      muscles: ["Abs"],
      progressionRule: "double_standard",
      primary: {
        name: "Captain's Chair / Hanging Knee Raise",
        equipmentType: "bodyweight",
        barId: "machine",
        loadStepOverride: 2,
        speed: "1s curl pelvis up / 0.5s / 3s lower slowly",
        cues: [
          "Curl pelvis up toward ribs at the top so abs flex — avoid swinging.",
          "Add a light dumbbell between feet once 3x15 is clean (log added weight)."
        ]
      },
      backup: {
        name: "Kneeling Rope Cable Crunch",
        equipmentType: "machine_stack",
        barId: "machine",
        speed: "1s crunch ribs to hips / 0.5s / 3s uncurl slowly",
        cues: [
          "Keep hips stationary and flex spine smoothly downward."
        ]
      }
    }
  },

  cardio: null,

  nutrition: {
    enabled: true,
    dietaryPatternLabel: "Strictly Egg-Free Vegetarian (Dairy OK — No Eggs, Meat, Poultry, or Fish)",
    foodRegion: "Pune, India",
    dailyCalories: 2420,
    macros: {
      proteinG: 110,
      carbsG: 342,
      fatG: 68
    },
    formula: {
      name: "Mifflin-St Jeor (Male, 58 kg, 170 cm, 22 yrs)",
      bmrKcal: 1538,
      activityFactor: 1.45,
      estimatedTdeeKcal: 2230,
      dailySurplusOrDeficitKcal: 190,
      uncertaintyNote:
        "Starting estimate with ~10% real-world variation (~2,005-2,455 kcal maintenance). Surplus uses ~7,700 kcal/kg as an approximate heuristic — let your 2-week weigh-in trend calibrate intake."
    },
    mealsPerDay: 4,
    sampleMeals: [
      {
        id: "m1",
        title: "Meal 1 — Pre-Workout (30-45 min before gym walk)",
        items: [
          "300 ml toned milk",
          "40 g rolled oats",
          "1 large banana + 1 tbsp honey or jaggery"
        ],
        swapNote: null,
        proteinG: 16,
        carbsG: 83,
        fatG: 12,
        kcal: 504
      },
      {
        id: "m2",
        title: "Meal 2 — Post-Workout / Office (Portable)",
        items: [
          "1 scoop vegetarian whey protein (30 g, green veg dot) in water",
          "2 slices whole-wheat bread (60 g) + 1 tbsp natural peanut butter (16 g)",
          "1 medium banana"
        ],
        swapNote: "No-whey swap: 250 g Greek yogurt / hung curd + 30 g roasted chana instead of whey.",
        proteinG: 35,
        carbsG: 59,
        fatG: 12,
        kcal: 484
      },
      {
        id: "m3",
        title: "Meal 3 — Home Lunch (~3 hrs later)",
        items: [
          "60 g paneer bhurji/sabzi (cooked in 1 tsp oil)",
          "1 katori toor/moong dal (35 g dry)",
          "2 wheat chapatis (60 g atta) + 135 g cooked rice (45 g dry)",
          "100 g dahi + kachumber salad"
        ],
        swapNote: null,
        proteinG: 33,
        carbsG: 107,
        fatG: 21,
        kcal: 749
      },
      {
        id: "m4",
        title: "Meal 4 — Home Dinner",
        items: [
          "25 g dry soya chunks masala/pulao (cooked in 2 tsp oil + mixed veggies)",
          "2 wheat chapatis (60 g atta, 1 tsp ghee) + 120 g cooked rice (40 g dry)",
          "15 g roasted peanuts or almonds"
        ],
        swapNote: null,
        proteinG: 28,
        carbsG: 94,
        fatG: 23,
        kcal: 695
      }
    ],
    cheatSheet: {
      title: "Pune Everyday Vegetarian Cheat Sheet",
      note: "All dairy & plant-based — zero eggs, meat, poultry, or fish.",
      groups: [
        {
          label: "High-Density Protein Anchors",
          items: [
            "Soya chunks (~52 g protein / 100 g dry)",
            "Vegetarian whey isolate/concentrate (~24 g / 30 g scoop; check green dot)",
            "Low-fat paneer or tofu (~12-20 g / 100 g)",
            "Hung curd / Greek yogurt (~8-10 g / 100 g)"
          ]
        },
        {
          label: "Everyday Pune Veg Staples",
          items: [
            "Toned milk & homemade dahi",
            "Moong, masoor, and toor dal",
            "Sprouted matki / moong usal, rajma, kala chana",
            "Besan chilla & roasted chana (portable desk snack)"
          ]
        },
        {
          label: "Easy Calorie Boosters (if scale stalls)",
          items: [
            "1 tbsp natural peanut butter (~95 kcal)",
            "1 tsp ghee on dal/chapati (~45 kcal)",
            "15 g roasted peanuts or almonds (~90 kcal)",
            "1 extra banana or 250 ml toned milk (~110-150 kcal)"
          ]
        }
      ]
    },
    supplementGroups: [
      {
        title: "Strong Evidence (Vegetarian-Checked)",
        items: [
          {
            name: "Creatine Monohydrate",
            dose: "3-5 g daily, plain unflavored powder",
            note: "Synthetic and vegetarian-friendly. Avoid gelatin capsules. May add ~0.5-1 kg of normal intracellular water weight in Weeks 1-2."
          },
          {
            name: "Vegetarian Whey Protein (Optional)",
            dose: "1 scoop (~24 g protein) for convenience",
            note: "Verify India's green vegetarian dot. Avoid blends containing egg albumin or animal collagen."
          }
        ]
      },
      {
        title: "Situational / Blood-Test Guided (Ask a Doctor)",
        items: [
          {
            name: "Vitamin B12 & Vitamin D3",
            dose: "Per blood test and clinician advice",
            note: "Commonly low in Indian vegetarian diets. Vegetarian flag: avoid standard gelatin softgels (INS 428) — choose tablets, drops, or lichen-based veg D3 capsules."
          },
          {
            name: "Omega-3 (Microalgae DHA/EPA)",
            dose: "Optional if dietary intake is low",
            note: "Vegetarian flag: standard fish oil is NOT vegetarian (fish + gelatin shell). Use microalgae DHA/EPA in plant softgels; flax/chia/walnuts supply ALA with modest EPA/DHA conversion."
          }
        ]
      }
    ]
  },

  tracking: {
    trackBodyweight: true,
    weighInFrequency: "DAILY",
    weighInSlotsPerWeek: 7,
    weighInDayLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    calibrator: {
      enabled: true,
      goalDirection: "GAIN",
      windowWeeks: 2,
      minWeighInsPerWeek: 4,
      stepKcal: 125,
      targetRateKgPerWeek: 0.17,
      lowThresholdKgPerWeek: 0.08,
      highThresholdKgPerWeek: 0.28,
      waterNoiseNote:
        "Daily water, salt, carbs, and starting creatine (+0.5-1 kg in Weeks 1-2) can distort short windows. Compare 2-week averages.",
      messages: {
        needData: "Log at least {min} weigh-ins in both the current week and {window} weeks prior before adjusting calories.",
        below: "Rate is below +{low} {unit}/wk — consider adding +{step} kcal/day.",
        onTrack: "Right inside your +{low} to +{high} {unit}/wk target zone — hold calories steady.",
        above: "Rate is above +{high} {unit}/wk — consider trimming -{step} kcal/day to keep gain lean."
      }
    },
    habits: [
      { id: "h_protein", label: "Hit ~110 g protein" },
      { id: "h_calories", label: "Hit daily calorie target (+/-100 kcal)" },
      { id: "h_sleep", label: "7.5+ hours sleep" },
      { id: "h_water", label: "~3 L water" },
      { id: "h_creatine", label: "Creatine (3-5 g)" }
    ],
    benchmarkLifts: [
      "ua_chest_press",
      "la_leg_press",
      "ub_db_ohp",
      "lb_db_rdl"
    ],
    restTimerPresetsSec: [60, 90, 120, 150]
  }
};
