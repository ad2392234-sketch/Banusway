// Sample study material for the Vidyankur demo institute.
// Each entry in `pages` becomes one PDF page; blocks are rendered in order.

export type Block =
  | { h: string } // heading
  | { p: string } // paragraph
  | { li: string[] } // bullet list
  | { box: string; title?: string }; // highlighted formula / tip box

export const NOTES_TITLE = "Physics | Chapter 5: Laws of Motion";
export const NOTES_SUBTITLE = "Vidyankur Coaching Centre, Nagpur | JEE 2027 Batch A | Class notes by Physics Dept.";

export const notesPages: Block[][] = [
  // Page 1
  [
    { h: "5.1 Force and Inertia" },
    {
      p: "A force is a push or a pull that changes (or tends to change) the state of rest or uniform motion of a body. Force is a vector: it has magnitude and direction. SI unit: newton (N). CGS unit: dyne. 1 N = 10^5 dyne.",
    },
    {
      p: "Inertia is the property of a body by which it resists any change in its state of rest or of uniform motion in a straight line. Mass is the measure of inertia: more mass means more inertia.",
    },
    { h: "Types of inertia" },
    {
      li: [
        "Inertia of rest: when a bus starts suddenly, passengers fall backwards, because the lower body moves with the bus while the upper body tends to stay at rest.",
        "Inertia of motion: when a moving bus brakes suddenly, passengers fall forwards. An athlete runs some distance before a long jump.",
        "Inertia of direction: when a car takes a sharp turn, passengers feel pushed outwards; mud flies off a rotating wheel along the tangent.",
      ],
    },
    { h: "5.2 Newton's First Law of Motion" },
    {
      p: "Every body continues in its state of rest or of uniform motion in a straight line unless it is compelled by an external unbalanced force to change that state.",
    },
    {
      box: "If the net external force on a body is zero, its acceleration is zero:  ΣF = 0  ⇒  a = 0  (velocity stays constant).",
      title: "Key idea",
    },
    {
      p: "The first law defines force qualitatively and also defines an inertial frame of reference: a frame in which the first law holds (a frame that is not accelerating). The Earth's surface is treated as an inertial frame for most JEE problems.",
    },
    {
      p: "Everyday examples: dust leaves a carpet when it is beaten with a stick; a coin on a card over a glass falls into the glass when the card is flicked away quickly.",
    },
  ],
  // Page 2
  [
    { h: "5.3 Linear Momentum" },
    {
      p: "Linear momentum of a body is the product of its mass and velocity: p = mv. It is a vector along v. SI unit: kg m/s.",
    },
    { h: "5.4 Newton's Second Law of Motion" },
    {
      p: "The rate of change of momentum of a body is directly proportional to the net external force applied on it and takes place in the direction of the force.",
    },
    {
      box: "F = dp/dt.  For constant mass:  F = m (dv/dt) = ma.\nIn component form: Fx = m ax, Fy = m ay, Fz = m az.",
      title: "Second law",
    },
    {
      li: [
        "F is the NET external force (vector sum of all external forces). Internal forces never appear in F = ma for the system.",
        "The second law is a local relation: the force at a point at an instant decides the acceleration at that instant.",
        "1 newton is the force that gives a 1 kg mass an acceleration of 1 m/s^2.",
      ],
    },
    { h: "5.5 Impulse" },
    {
      p: "When a large force acts for a short time (hitting, catching, collisions), we use impulse. Impulse J = F × Δt = change in momentum Δp (impulse-momentum theorem). SI unit: N s (same as kg m/s).",
    },
    {
      box: "J = F_avg × Δt = Δp = m(v − u)",
      title: "Impulse-momentum theorem",
    },
    {
      p: "Why a fielder pulls his hands back while catching a cricket ball: the change in momentum of the ball is fixed. Pulling the hands back increases the time Δt over which the ball stops, so the average force F = Δp/Δt on the hands is smaller and it hurts less. The same idea explains why we jump on sand rather than on a cement floor, and why cars have crumple zones and air bags.",
    },
    { h: "Solved example 5.1" },
    {
      p: "A cricket ball of mass 150 g moving at 20 m/s is caught and brought to rest in 0.1 s. Find the average force on the fielder's hands.\nSolution: Δp = m(v − u) = 0.15 × (0 − 20) = −3 kg m/s. F = Δp/Δt = −3/0.1 = −30 N. Magnitude 30 N, opposite to the ball's motion. If the fielder takes 0.5 s instead, the force drops to 6 N.",
    },
  ],
  // Page 3
  [
    { h: "5.6 Newton's Third Law of Motion" },
    {
      p: "To every action there is an equal and opposite reaction. If body A exerts a force F_AB on body B, then B exerts a force F_BA on A such that F_AB = −F_BA.",
    },
    {
      li: [
        "Action and reaction act on DIFFERENT bodies, so they never cancel each other.",
        "They act simultaneously; neither is the cause of the other.",
        "They are of the same nature (both gravitational, both contact, etc.).",
        "Weight (Earth pulls the book) and normal reaction (table pushes the book) are NOT an action-reaction pair: both act on the book. The reaction to the book's weight is the book pulling the Earth upwards.",
      ],
    },
    { h: "5.7 Conservation of Linear Momentum" },
    {
      p: "If the net external force on a system is zero, the total linear momentum of the system remains constant. It follows from the second and third laws: internal forces come in equal and opposite pairs and cancel for the system as a whole.",
    },
    { box: "If F_ext = 0:  m1 u1 + m2 u2 = m1 v1 + m2 v2", title: "Conservation of momentum" },
    { h: "Recoil of a gun" },
    {
      p: "Before firing, gun and bullet are at rest, so total momentum = 0. After firing: M V + m v = 0, so V = −m v / M. The negative sign shows the gun moves backwards (recoils). Because M is much larger than m, the recoil speed is much smaller than the bullet's speed.",
    },
    { h: "Solved example 5.2" },
    {
      p: "A gun of mass 4 kg fires a bullet of mass 20 g with a speed of 400 m/s. Find the recoil velocity of the gun.\nSolution: V = −m v / M = −(0.020 × 400)/4 = −2 m/s. The gun recoils at 2 m/s opposite to the bullet.",
    },
    {
      p: "Rocket propulsion works on the same principle: hot gases are pushed backwards, and the rocket gains equal and opposite momentum forwards. A rocket does not need air to push against.",
    },
  ],
  // Page 4
  [
    { h: "5.8 Free Body Diagrams (FBD)" },
    {
      p: "To solve any Laws of Motion problem: (1) choose the body, (2) draw it alone as a dot or box, (3) show every force acting ON it (weight mg, normal reaction N, tension T, friction f, applied force), (4) choose axes along and perpendicular to the acceleration, (5) apply ΣF = ma along each axis.",
    },
    {
      li: [
        "Normal reaction N acts perpendicular to the contact surface, away from the surface.",
        "Tension T in a light (massless) string is the same throughout and always pulls the body along the string.",
        "For a light, frictionless pulley, tension is the same on both sides.",
      ],
    },
    { h: "5.9 Apparent Weight in a Lift" },
    {
      p: "A person of mass m stands on a weighing machine in a lift. The machine reads the normal reaction N. Forces on the person: mg downwards, N upwards.",
    },
    {
      box: "Lift accelerating upwards (a):   N − mg = ma  ⇒  N = m(g + a)   (feels heavier)\nLift accelerating downwards (a): mg − N = ma  ⇒  N = m(g − a)   (feels lighter)\nUniform velocity (a = 0):          N = mg\nFree fall (cable breaks, a = g):   N = 0   (weightlessness)",
      title: "Apparent weight",
    },
    {
      p: "Note: what matters is the direction of acceleration, not the direction of velocity. A lift moving up but slowing down has downward acceleration, so the person feels lighter.",
    },
    { h: "5.10 Atwood Machine" },
    {
      p: "Two masses m1 > m2 hang from a light string over a light frictionless pulley. Taking m1 moving down: m1 g − T = m1 a and T − m2 g = m2 a. Adding the equations eliminates T.",
    },
    { box: "a = (m1 − m2) g / (m1 + m2)        T = 2 m1 m2 g / (m1 + m2)", title: "Atwood machine results" },
    { h: "Solved example 5.3" },
    {
      p: "m1 = 5 kg and m2 = 3 kg in an Atwood machine (g = 10 m/s^2). a = (5 − 3)×10/8 = 2.5 m/s^2. T = 2×5×3×10/8 = 37.5 N.",
    },
  ],
  // Page 5
  [
    { h: "5.11 Friction" },
    {
      p: "Friction is the force that opposes relative motion (or the tendency of relative motion) between two surfaces in contact. It acts along the surface, opposite to the relative motion or its tendency.",
    },
    {
      li: [
        "Static friction f_s adjusts itself: it equals the applied force until the body starts to move. f_s ≤ μs N.",
        "Limiting friction is the maximum static friction: f_max = μs N.",
        "Kinetic friction acts once the body slides: f_k = μk N. Always μk < μs.",
        "Friction does not depend on the area of contact (for the JEE syllabus); it depends on the nature of surfaces and on N.",
      ],
    },
    { box: "f_s ≤ μs N,   f_k = μk N,   μk < μs", title: "Laws of friction" },
    { h: "Angle of friction and angle of repose" },
    {
      p: "Angle of friction λ: angle between the resultant of N and f_max and the normal. tan λ = μs. Angle of repose α: the maximum inclination of a plane at which a block just stays at rest. tan α = μs. Hence angle of friction = angle of repose.",
    },
    { h: "Block sliding down a rough incline (angle θ)" },
    {
      p: "Along the incline: mg sin θ − μk mg cos θ = ma. Perpendicular: N = mg cos θ.",
    },
    { box: "a = g (sin θ − μk cos θ)     (block slides only if tan θ > μs)", title: "Rough incline" },
    { h: "Pulling vs pushing a lawn roller" },
    {
      p: "When we pull with force F at angle θ above the horizontal, the vertical component F sin θ reduces the normal reaction: N = mg − F sin θ, so friction is less. When we push at angle θ, N = mg + F sin θ, so friction is more. Therefore pulling is easier than pushing.",
    },
    { h: "Solved example 5.4" },
    {
      p: "A 10 kg block on a horizontal floor (μs = 0.5, μk = 0.4, g = 10 m/s^2) is pushed with 40 N. Limiting friction = 0.5 × 100 = 50 N > 40 N, so the block does not move; static friction = 40 N. If pushed with 60 N it moves: a = (60 − 0.4×100)/10 = 2 m/s^2.",
    },
  ],
  // Page 6
  [
    { h: "5.12 Dynamics of Circular Motion" },
    {
      p: "A body moving in a circle of radius r with speed v needs a net force towards the centre (centripetal force) F_c = m v^2 / r = m ω^2 r. Centripetal force is not a new kind of force: it is supplied by tension, friction, gravity or a component of the normal reaction.",
    },
    { h: "Car on a level circular road" },
    {
      p: "Friction provides the centripetal force: m v^2 / r ≤ μs m g, so the maximum safe speed is v_max = √(μs r g).",
    },
    { h: "Banking of roads" },
    {
      p: "The outer edge of the road is raised so that a component of the normal reaction provides centripetal force. Without friction, the ideal (optimum) speed is given by tan θ = v^2/(r g).",
    },
    {
      box: "No friction:  v_o = √(r g tan θ)\nWith friction: v_max = √[ r g (μs + tan θ) / (1 − μs tan θ) ]",
      title: "Banked road",
    },
    { h: "5.13 Pseudo Force (Non-inertial frames)" },
    {
      p: "In a frame accelerating with acceleration a0, Newton's laws work only if we add a pseudo force −m a0 on every body (opposite to the frame's acceleration). Example: a pendulum in a car accelerating at a0 hangs at angle θ with the vertical where tan θ = a0 / g.",
    },
    { h: "Teacher's tips and common mistakes" },
    {
      li: [
        "Always draw the FBD first. Most wrong answers come from a missing or extra force.",
        "Do not write 'centrifugal force' in an inertial frame. Use it only as a pseudo force in the rotating frame.",
        "Do not use f = μs N blindly: static friction equals μs N only at the point of slipping.",
        "Check the direction of acceleration, not velocity, in lift problems.",
        "Units: convert grams to kg and km/h to m/s (multiply by 5/18) before substituting.",
      ],
    },
  ],
];

export const QB_TITLE = "Physics | Laws of Motion | Question Bank";
export const QB_SUBTITLE = "Vidyankur Coaching Centre, Nagpur | Collected from Weekly Tests (Jul-Sep 2026) | Answers with short solutions";

export type QbQuestion = {
  q: string;
  options: [string, string, string, string];
  answer: "A" | "B" | "C" | "D";
  difficulty: "Easy" | "Medium" | "Hard";
  source: string;
  solution: string;
};

export const questionBank: QbQuestion[] = [
  { q: "A passenger standing in a bus falls backwards when the bus starts suddenly. This is due to:", options: ["Inertia of motion", "Inertia of rest", "Inertia of direction", "Newton's third law"], answer: "B", difficulty: "Easy", source: "Weekly Test 3 (12 Jul 2026)", solution: "The lower body moves with the bus; the upper body tends to remain at rest (inertia of rest)." },
  { q: "The SI unit of impulse is:", options: ["N/s", "N s", "kg m/s^2", "J s"], answer: "B", difficulty: "Easy", source: "Weekly Test 3 (12 Jul 2026)", solution: "J = F Δt, so the unit is N s (equivalently kg m/s)." },
  { q: "A body of mass 2 kg is acted upon by a net force of 10 N. Its acceleration is:", options: ["20 m/s^2", "5 m/s^2", "0.2 m/s^2", "12 m/s^2"], answer: "B", difficulty: "Easy", source: "Weekly Test 3 (12 Jul 2026)", solution: "a = F/m = 10/2 = 5 m/s^2." },
  { q: "Action and reaction forces do not cancel each other because:", options: ["They are unequal", "They act on different bodies", "They act at different times", "One of them is a pseudo force"], answer: "B", difficulty: "Easy", source: "Weekly Test 4 (19 Jul 2026)", solution: "Third-law pairs always act on different bodies." },
  { q: "A man of mass 60 kg stands on a weighing machine in a lift accelerating upwards at 2 m/s^2 (g = 10 m/s^2). The reading is:", options: ["600 N", "480 N", "720 N", "120 N"], answer: "C", difficulty: "Easy", source: "Weekly Test 4 (19 Jul 2026)", solution: "N = m(g + a) = 60 × 12 = 720 N." },
  { q: "A ball of mass 0.5 kg moving at 10 m/s hits a wall and rebounds with the same speed. Contact time is 0.05 s. Average force on the wall is:", options: ["100 N", "200 N", "50 N", "0 N"], answer: "B", difficulty: "Medium", source: "Weekly Test 4 (19 Jul 2026)", solution: "Δp = 0.5 × (10 − (−10)) = 10 kg m/s. F = 10/0.05 = 200 N." },
  { q: "A gun of mass 5 kg fires a 25 g bullet at 300 m/s. The recoil speed of the gun is:", options: ["1.5 m/s", "15 m/s", "0.15 m/s", "3 m/s"], answer: "A", difficulty: "Medium", source: "Weekly Test 5 (2 Aug 2026)", solution: "V = m v / M = 0.025 × 300 / 5 = 1.5 m/s." },
  { q: "In an Atwood machine, m1 = 3 kg and m2 = 2 kg (g = 10 m/s^2). The acceleration of the masses is:", options: ["2 m/s^2", "5 m/s^2", "10 m/s^2", "1 m/s^2"], answer: "A", difficulty: "Medium", source: "Weekly Test 5 (2 Aug 2026)", solution: "a = (m1 − m2) g/(m1 + m2) = 1 × 10/5 = 2 m/s^2." },
  { q: "In the Atwood machine of the previous question, the tension in the string is:", options: ["20 N", "24 N", "30 N", "12 N"], answer: "B", difficulty: "Medium", source: "Weekly Test 5 (2 Aug 2026)", solution: "T = 2 m1 m2 g/(m1 + m2) = 2 × 3 × 2 × 10/5 = 24 N." },
  { q: "A block of mass 4 kg rests on a horizontal surface (μs = 0.5, g = 10 m/s^2). A horizontal force of 15 N is applied. The friction force is:", options: ["20 N", "15 N", "5 N", "0 N"], answer: "B", difficulty: "Medium", source: "Weekly Test 6 (16 Aug 2026)", solution: "Limiting friction = 0.5 × 40 = 20 N > 15 N, so the block stays at rest and static friction = applied force = 15 N." },
  { q: "The angle of repose for a surface is 30°. The coefficient of static friction is:", options: ["1/√3", "√3", "1/2", "√3/2"], answer: "A", difficulty: "Medium", source: "Weekly Test 6 (16 Aug 2026)", solution: "μs = tan α = tan 30° = 1/√3." },
  { q: "A block slides down a rough incline of angle 37° (μk = 0.5, g = 10 m/s^2, sin 37° = 0.6). Its acceleration is:", options: ["6 m/s^2", "2 m/s^2", "4 m/s^2", "1 m/s^2"], answer: "B", difficulty: "Medium", source: "Weekly Test 6 (16 Aug 2026)", solution: "a = g(sin θ − μk cos θ) = 10(0.6 − 0.5 × 0.8) = 2 m/s^2." },
  { q: "Pulling a lawn roller is easier than pushing it because when pulling:", options: ["Weight decreases", "Normal reaction decreases", "Coefficient of friction decreases", "Normal reaction increases"], answer: "B", difficulty: "Easy", source: "Weekly Test 6 (16 Aug 2026)", solution: "N = mg − F sin θ when pulling, so friction μN is smaller." },
  { q: "The maximum speed of a car on a level circular road of radius 50 m (μs = 0.2, g = 10 m/s^2) is:", options: ["10 m/s", "100 m/s", "5 m/s", "20 m/s"], answer: "A", difficulty: "Medium", source: "Weekly Test 7 (30 Aug 2026)", solution: "v = √(μ r g) = √(0.2 × 50 × 10) = 10 m/s." },
  { q: "A road of radius 100 m is banked so that a car at 72 km/h needs no friction (g = 10 m/s^2). tan θ equals:", options: ["0.4", "0.2", "0.72", "4"], answer: "A", difficulty: "Medium", source: "Weekly Test 7 (30 Aug 2026)", solution: "v = 72 × 5/18 = 20 m/s. tan θ = v^2/(r g) = 400/1000 = 0.4." },
  { q: "A pendulum hangs from the roof of a car accelerating at 10 m/s^2 (g = 10 m/s^2). The angle of the string with the vertical is:", options: ["30°", "45°", "60°", "0°"], answer: "B", difficulty: "Medium", source: "Weekly Test 7 (30 Aug 2026)", solution: "tan θ = a/g = 1, so θ = 45°." },
  { q: "A lift is moving upwards but slowing down at 2 m/s^2. A 50 kg person inside has an apparent weight of (g = 10 m/s^2):", options: ["600 N", "500 N", "400 N", "100 N"], answer: "C", difficulty: "Hard", source: "Weekly Test 8 (13 Sep 2026)", solution: "Acceleration is downwards (slowing while moving up). N = m(g − a) = 50 × 8 = 400 N." },
  { q: "Two blocks of 2 kg and 3 kg on a smooth floor are in contact. A 20 N force pushes the 2 kg block. The contact force between the blocks is:", options: ["8 N", "12 N", "20 N", "4 N"], answer: "B", difficulty: "Hard", source: "Weekly Test 8 (13 Sep 2026)", solution: "a = 20/5 = 4 m/s^2. Contact force on the 3 kg block = 3 × 4 = 12 N." },
  { q: "A 2 kg block is placed on a 4 kg block lying on a smooth floor. μs between the blocks is 0.3 (g = 10 m/s^2). The maximum horizontal force on the lower block so that the blocks move together is:", options: ["6 N", "12 N", "18 N", "24 N"], answer: "C", difficulty: "Hard", source: "Weekly Test 8 (13 Sep 2026)", solution: "The top block's maximum acceleration = μs g = 3 m/s^2. F_max = (2 + 4) × 3 = 18 N." },
  { q: "A road of radius 40 m is banked with tan θ = 0.25 and μs = 0.6 (g = 10 m/s^2). The maximum safe speed is:", options: ["10 m/s", "15 m/s", "20 m/s", "25 m/s"], answer: "C", difficulty: "Hard", source: "Weekly Test 9 (27 Sep 2026)", solution: "v^2 = r g (μs + tan θ)/(1 − μs tan θ) = 400 × 0.85/0.85 = 400, so v = 20 m/s." },
];
