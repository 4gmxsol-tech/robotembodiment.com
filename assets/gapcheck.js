/* Gap Check v1 - rule-based embodiment gap estimator. Heuristic planning aid, not a research result. */
(function (root) {
  'use strict';
  var G = 'https://robotembodiment.com/';
  var ROBOTS = [
    { id: 'franka-research-3', name: 'Franka Research 3', maker: 'Franka Robotics', cat: 'arm', base: 'fixed', arms: 1, armDof: 7, totalDof: 7, ee: 'gripper', handDof: 1, payload: 3, hz: 1000, sensors: ['joint_torque'], sensorsKnown: true, actions: ['joint_pos', 'joint_vel', 'joint_torque', 'eef_pose'], conf: 'manufacturer',
      notes: '7-DoF arm, 3 kg payload, 1 kHz motion control, torque sensor in every joint. End effector assumed to be a parallel gripper (typical setup, not part of the arm datasheet).',
      src: ['https://franka.de/franka-research-3', 'https://www.megarobotics.de/products/franka-research-3'] },
    { id: 'ur5e', name: 'UR5e', maker: 'Universal Robots', cat: 'arm', base: 'fixed', arms: 1, armDof: 6, totalDof: 6, ee: 'gripper', handDof: 1, payload: 5, hz: null, sensors: ['ft_sensor'], sensorsKnown: true, actions: ['joint_pos', 'joint_vel', 'eef_pose'], conf: 'manufacturer',
      notes: '6 rotating joints, 5 kg payload, 850 mm reach, force/torque sensing at the tool flange. Control rate not listed on the datasheet page used. Gripper assumed (typical setup).',
      src: ['https://www.universal-robots.com/manuals/EN/HTML/SW5_26/Content/prod-usr-man/complianceUR5e/H_g5_sections/appendix_g5/tech_spec_sheet.htm'] },
    { id: 'kinova-gen3', name: 'Kinova Gen3 (7 DoF)', maker: 'Kinova', cat: 'arm', base: 'fixed', arms: 1, armDof: 7, totalDof: 7, ee: 'gripper', handDof: 1, payload: 4, hz: 1000, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'joint_vel', 'joint_torque', 'eef_pose'], conf: 'manufacturer',
      notes: '7 DoF, 4 kg mid-range continuous payload, closed-loop low-level control at 1 kHz. Sensors depend on the vision module fitted, so sensing is left unknown. Gripper assumed.',
      src: ['https://www.roscomponents.com/wp-content/uploads/2024/11/TS-014_KINOVA_Gen3_Ultra_lightweight_robot_7DOF-Specifications_EN_R01.pdf', 'https://www.kinovarobotics.com/uploads/Kinova_Onepager_Gen3_2026_EN.pdf'] },
    { id: 'xarm7', name: 'UFACTORY xArm 7', maker: 'UFACTORY', cat: 'arm', base: 'fixed', arms: 1, armDof: 7, totalDof: 7, ee: 'gripper', handDof: 1, payload: 3.5, hz: null, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'joint_vel', 'eef_pose'], conf: 'manufacturer',
      notes: '7 DoF, 3.5 kg payload, 700 mm reach, +/-0.1 mm repeatability. Gripper assumed.',
      src: ['https://www.shop.ufactory.cc/products/xarm-7', 'https://docs.xarm.ufactory.cc/8.technical_specifications.html'] },
    { id: 'aloha-viperx', name: 'ALOHA bimanual (ViperX 300)', maker: 'Stanford / Trossen', cat: 'arm', base: 'fixed', arms: 2, armDof: 6, totalDof: 14, ee: 'gripper', handDof: 1, payload: 0.75, hz: 50, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'gripper_width'], conf: 'manufacturer',
      notes: 'Two 6-DoF follower arms plus grippers, 0.75 kg working payload. 50 Hz is the control rate used in the ALOHA paper. Four cameras (top, front, two wrist); camera views are not scored. The 50 Hz teleoperation and recording rate and joint-position actions are stated in the ALOHA paper.',
      src: ['https://docs.trossenrobotics.com/interbotix_xsarms_docs/specifications/avx300s.html', 'https://tonyzhaozh.github.io/aloha/aloha.pdf'] },
    { id: 'so-101', name: 'SO-101 (LeRobot)', maker: 'Hugging Face / community', cat: 'arm', base: 'fixed', arms: 1, armDof: 5, totalDof: 6, ee: 'gripper', handDof: 1, payload: null, hz: null, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'gripper_width'], conf: 'typical',
      notes: 'Low-cost arm with six Feetech STS3215 servos (five joints plus gripper). Camera setup is up to the builder, so sensing is left unknown.',
      src: ['https://huggingface.co/docs/lerobot/so101', 'https://www.seeedstudio.com/SO-101-Assembled-Kit-Pro-p-6691.html'] },
    { id: 'stretch-3', name: 'Stretch 3', maker: 'Hello Robot', cat: 'mobile', base: 'wheeled', arms: 1, armDof: null, totalDof: null, ee: 'gripper', handDof: 1, payload: 2, hz: null, sensors: [], sensorsKnown: false, actions: ['base_vel', 'joint_pos', 'eef_pose', 'gripper_width'], conf: 'manufacturer',
      notes: 'Wheeled mobile manipulator, telescoping arm with 0.52 m reach and 2 kg recommended payload. Joint count and sensors not taken from a source, so they are left unknown.',
      src: ['https://hello-stretch3.com/stretch-3-product', 'https://github.com/hello-robot/stretch_hardware_guides/blob/master/docs/hardware_guide_stretch_3.md'] },
    { id: 'unitree-g1', name: 'Unitree G1 (EDU, Dex3-1)', maker: 'Unitree', cat: 'humanoid', base: 'legged', arms: 2, armDof: 5, totalDof: 23, ee: 'hand', handDof: 7, payload: 3, hz: null, sensors: ['tactile'], sensorsKnown: false, actions: ['joint_pos', 'joint_vel', 'locomotion_cmd', 'hand_joint'], conf: 'manufacturer',
      notes: '23 to 43 DoF depending on version, 5 DoF per arm, about 3 kg arm load. The EDU version can carry the 7-DoF Dex3-1 three-finger hand with 33 tactile sensors. Camera set not taken from a source.',
      src: ['https://www.unitree.com/g1/', 'https://www.unitree.com/Dex3-1/', 'https://support.unitree.com/home/en/G1_developer/about_G1'] },
    { id: 'unitree-h1', name: 'Unitree H1', maker: 'Unitree', cat: 'humanoid', base: 'legged', arms: 2, armDof: 4, totalDof: 19, ee: 'none', handDof: null, payload: null, hz: null, sensors: ['lidar', 'depth'], sensorsKnown: false, actions: ['joint_pos', 'joint_vel', 'locomotion_cmd'], conf: 'manufacturer',
      notes: '19 DoF (4 per arm, 5 per leg, 1 waist), about 180 cm and 47 kg, 3D LiDAR plus depth camera. Hands are optional add-ons, so none is assumed.',
      src: ['https://www.unitree.com/h1/', 'https://support.unitree.com/home/en/H1_developer/About_H1'] },
    { id: 'agility-digit', name: 'Agility Digit', maker: 'Agility Robotics', cat: 'humanoid', base: 'legged', arms: 2, armDof: null, totalDof: 16, ee: 'unknown', handDof: null, payload: 23, hz: null, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'locomotion_cmd'], conf: 'third-party',
      notes: 'Digit 5 payload up to 23 kg (50 lb) is from the manufacturer sheet. The 16 DoF figure is from a third-party spec page for an earlier version, and sources disagree on arm DoF, so arm DoF is left unknown.',
      src: ['https://resources.agilityrobotics.com/hubfs/Digit%205%20Product%20Sheet.pdf', 'https://www.humanoidaccessories.com/robots/digit-v4'] },
    { id: 'figure-03', name: 'Figure 03', maker: 'Figure AI', cat: 'humanoid', base: 'legged', arms: 2, armDof: null, totalDof: 30, ee: 'hand', handDof: null, payload: 20, hz: null, sensors: ['tactile', 'wrist_cam', 'rgb'], sensorsKnown: false, actions: ['joint_pos', 'locomotion_cmd', 'hand_joint'], conf: 'third-party',
      notes: '173 cm, 61 kg, 20 kg payload. Figure confirms tactile fingertips and an embedded palm camera in each hand. Height, weight, payload and the 30 DoF count come from a third-party database, not from the Figure page, so they are rough.',
      src: ['https://www.figure.ai/news/introducing-figure-03', 'https://humanoidarena.ai/robots/figure-03'] },
    { id: 'apptronik-apollo', name: 'Apptronik Apollo', maker: 'Apptronik', cat: 'humanoid', base: 'legged', arms: 2, armDof: null, totalDof: 71, ee: 'unknown', handDof: null, payload: 25, hz: null, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'locomotion_cmd'], conf: 'third-party',
      notes: '173 cm, 73 kg, 25 kg payload. All numbers here come from a community-maintained database and the 71 DoF count probably includes hands, so treat it as rough.',
      src: ['https://humanoidarena.ai/robots/apptronik-apollo', 'https://apptronik.com/news-collection/apptronik-unveils-apollo'] },
    { id: 'atlas', name: 'Boston Dynamics Atlas', maker: 'Boston Dynamics', cat: 'humanoid', base: 'legged', arms: 2, armDof: null, totalDof: 56, ee: 'hand', handDof: null, payload: null, hz: null, sensors: ['tactile', 'rgb'], sensorsKnown: false, actions: ['joint_pos', 'locomotion_cmd', 'hand_joint'], conf: 'manufacturer',
      notes: '1.9 m, 90 kg, 56 DoF, tactile fingers and palm, 360-degree camera view (spec sheet rev 10/15/2026).',
      src: ['https://bostondynamics.com/wp-content/uploads/2026/01/atlas-spec-sheet.pdf'] },
    { id: '1x-neo', name: '1X NEO', maker: '1X', cat: 'humanoid', base: 'legged', arms: 2, armDof: 7, totalDof: 75, ee: 'hand', handDof: 22, payload: 8.16, hz: null, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'locomotion_cmd', 'hand_joint'], conf: 'manufacturer',
      notes: 'Per 1X: hands 22x2, arms 7x2, neck 3, legs 6x2 (spine 2 per iFixit, so 75 total is a sum). Arm payload 18 lb (8.16 kg).',
      src: ['https://www.1x.tech/neo', 'https://www.ifixit.com/Device/NEO'] },
    { id: 'fourier-gr1', name: 'Fourier GR-1', maker: 'Fourier', cat: 'humanoid', base: 'legged', arms: 2, armDof: null, totalDof: 44, ee: 'unknown', handDof: null, payload: 3, hz: null, sensors: [], sensorsKnown: false, actions: ['joint_pos', 'joint_vel', 'locomotion_cmd'], conf: 'manufacturer',
      notes: 'Up to 44 DoF (44 joint actuators), 165 cm, about 55 kg, about 3 kg per-hand payload.',
      src: ['http://support.fftai.cn/main/en/concepts/mechanical_system/', 'https://www.robotseuropa.com/Fourier-GR1.htm'] },
    { id: 'booster-t1', name: 'Booster T1', maker: 'Booster Robotics', cat: 'humanoid', base: 'legged', arms: 2, armDof: null, totalDof: 23, ee: 'unknown', handDof: null, payload: null, hz: null, sensors: ['depth'], sensorsKnown: false, actions: ['joint_pos', 'joint_vel', 'locomotion_cmd'], conf: 'manufacturer',
      notes: '23 DoF (expandable), about 1.2 m and 30 kg, depth camera in the head.',
      src: ['https://boosterrobots.com/products/humanoid-robots/booster-t1/', 'https://static.generation-robots.com/media/user-manual-booster-t1-en.pdf'] },
    { id: 'shadow-hand', name: 'Shadow Dexterous Hand', maker: 'Shadow Robot', cat: 'hand', base: 'none', arms: 0, armDof: null, totalDof: 20, ee: 'hand', handDof: 20, payload: null, hz: null, sensors: [], sensorsKnown: false, actions: ['hand_joint'], conf: 'manufacturer',
      notes: 'Five-finger hand with 20 actuated DoF (24 movements counting coupled joints). End effector only.',
      src: ['https://shadowrobot.com/dexterous-hand-series/'] },
    { id: 'dex3-1', name: 'Unitree Dex3-1', maker: 'Unitree', cat: 'hand', base: 'none', arms: 0, armDof: null, totalDof: 7, ee: 'hand', handDof: 7, payload: null, hz: null, sensors: ['tactile'], sensorsKnown: true, actions: ['hand_joint'], conf: 'manufacturer',
      notes: 'Three-finger hand, 7 DoF, 33 tactile sensors, 710 g. End effector only.',
      src: ['https://www.unitree.com/Dex3-1/'] },
    { id: 'robotiq-2f-85', name: 'Robotiq 2F-85', maker: 'Robotiq', cat: 'hand', base: 'none', arms: 0, armDof: null, totalDof: 1, ee: 'gripper', handDof: 1, payload: 5, hz: null, sensors: [], sensorsKnown: false, actions: ['gripper_width'], conf: 'manufacturer',
      notes: 'Two-finger adaptive gripper, 85 mm stroke, 20 to 235 N grip force, 5 kg form-fit payload. End effector only.',
      src: ['https://robotiq.com/hubfs/Product-sheets/Adaptive%20Grippers/Product-sheet-Adaptive-Grippers-EN.pdf', 'https://docs.pal-robotics.com/edge/hardware/end-effectors/end-effector-robotiq'] },
    { id: 'human-video', name: 'Human demonstration video', maker: 'n/a', cat: 'human', base: 'human', arms: 2, armDof: 7, totalDof: null, ee: 'hand', handDof: 20, payload: null, hz: 30, sensors: ['rgb'], sensorsKnown: true, actions: [], conf: 'typical',
      notes: 'Typical case: a person filmed with a normal RGB camera (about 30 fps). No robot action labels and no force or proprioception. Arm and hand DoF are rough human values.',
      src: [G + 'articles/how-robots-learn-from-human-demonstrations.html'] }
  ];

  var AXES = [
    { key: 'kin', label: 'Body and kinematics', w: 0.25 },
    { key: 'act', label: 'Action space', w: 0.20 },
    { key: 'sen', label: 'Sensing', w: 0.20 },
    { key: 'dyn', label: 'Dynamics and control rate', w: 0.15 },
    { key: 'ee', label: 'Hand and contact', w: 0.20 }
  ];

  var GUIDES = {
    gap: [G + 'articles/robot-embodiment-gap.html', 'The embodiment gap'],
    cross: [G + 'articles/cross-embodiment-learning.html', 'Cross-embodiment learning'],
    human: [G + 'articles/how-robots-learn-from-human-demonstrations.html', 'How robots learn from human demonstrations'],
    s2r: [G + 'articles/sim-to-real-robotics.html', 'Sim-to-real robotics'],
    ctrl: [G + 'articles/humanoid-robot-control.html', 'Humanoid robot control'],
    manip: [G + 'articles/robot-manipulation-explained.html', 'Robot manipulation explained'],
    imit: [G + 'articles/imitation-learning-for-robots.html', 'Imitation learning for robots'],
    data: [G + 'articles/robot-data-why-physical-data-matters.html', 'Why physical robot data matters'],
    tele: [G + 'articles/teleoperation-in-robotics.html', 'Teleoperation in robotics']
  };

  function clamp(x) { return Math.max(0, Math.min(100, x)); }
  function known(v) { return v !== null && v !== undefined && !isNaN(v); }
  function jacc(a, b) {
    var sa = {}, sb = {}, i, inter = 0, uni = 0, k;
    for (i = 0; i < a.length; i++) sa[a[i]] = 1;
    for (i = 0; i < b.length; i++) sb[b[i]] = 1;
    for (k in sa) { uni++; if (sb[k]) inter++; }
    for (k in sb) if (!sa[k]) uni++;
    return uni ? inter / uni : 1;
  }
  var BASE_COST = { 'fixed|wheeled': 30, 'wheeled|fixed': 30, 'fixed|legged': 60, 'legged|fixed': 45, 'wheeled|legged': 50, 'legged|wheeled': 40,
    'human|fixed': 30, 'human|wheeled': 35, 'human|legged': 45 };
  var NAMES = { joint_pos: 'joint position', joint_vel: 'joint velocity', joint_torque: 'joint torque', eef_pose: 'end-effector pose', base_vel: 'base velocity', locomotion_cmd: 'locomotion command', gripper_width: 'gripper width', hand_joint: 'hand joint targets' };
  function nm(list) { return list.map(function (x) { return NAMES[x] || x; }).join(', ') || 'none'; }

  function kin(a, b) {
    if (a.cat === 'hand' || b.cat === 'hand') return { score: null, why: ['Not compared: one side is an end effector only, so body kinematics do not apply.'] };
    var why = [], s = 0;
    if (a.base !== b.base) {
      var c = BASE_COST[a.base + '|' + b.base]; if (!known(c)) c = 40;
      s += c; why.push('Different base type (' + a.base + ' to ' + b.base + '): +' + c + '.');
    } else why.push('Same base type (' + a.base + ').');
    var dc = Math.min(50, Math.abs(a.arms - b.arms) * 25);
    if (dc) { s += dc; why.push('Arm count differs (' + a.arms + ' to ' + b.arms + '): +' + dc + '.'); }
    var unk = false;
    if (known(a.armDof) && known(b.armDof)) {
      var d = Math.min(60, Math.abs(a.armDof - b.armDof) * 15);
      if (d) { s += d; why.push('Arm DoF differs (' + a.armDof + ' to ' + b.armDof + '): +' + d + '.'); } else why.push('Same arm DoF (' + a.armDof + ').');
    } else if (known(a.totalDof) && known(b.totalDof)) {
      var t = Math.min(60, Math.round(40 * Math.abs(Math.log(a.totalDof / b.totalDof))));
      s += t; why.push('Arm DoF unknown on one side, so total DoF is used as a rough proxy (' + a.totalDof + ' to ' + b.totalDof + '): +' + t + '.'); unk = true;
    } else { why.push('Arm and total DoF are not both known, so joint-level mismatch is not scored.'); unk = true; }
    return { score: clamp(s), why: why, partial: unk };
  }
  function act(a, b) {
    if (a.cat === 'human') return { score: 70, why: ['Human video has no robot action labels. Actions must be inferred from motion (retargeting or a learned mapping) before a policy can use them.'] };
    if (!a.actions.length || !b.actions.length) return { score: null, why: ['Action interface not known for one side.'] };
    var j = jacc(a.actions, b.actions), s = Math.round((1 - j) * 80);
    var shared = a.actions.filter(function (x) { return b.actions.indexOf(x) >= 0; });
    var why = ['Shared command types: ' + nm(shared) + '.'];
    var onlyA = a.actions.filter(function (x) { return b.actions.indexOf(x) < 0; }), onlyB = b.actions.filter(function (x) { return a.actions.indexOf(x) < 0; });
    if (onlyA.length) why.push('Only the source offers: ' + nm(onlyA) + '.');
    if (onlyB.length) why.push('Only the target offers: ' + nm(onlyB) + '.');
    why.push('Action interfaces are typical research interfaces, not a guarantee of what your setup exposes.');
    return { score: clamp(s), why: why };
  }
  var INTRINSIC = ['force', 'tactile', 'lidar'];
  function intr(l) {
    var out = [];
    l.forEach(function (x) {
      var y = (x === 'joint_torque' || x === 'ft_sensor') ? 'force' : x;
      if (INTRINSIC.indexOf(y) >= 0 && out.indexOf(y) < 0) out.push(y);
    });
    return out;
  }
  function sen(a, b) {
    var cam = 'Cameras depend on how each robot is set up, so they are not scored: match camera views, image size and frame rate yourself.';
    if (a.cat === 'human') return { score: 40, why: ['Human video carries no force, touch or joint-state signals. A policy that needs them cannot get them from the source data: +40.', cam] };
    var sa = intr(a.sensors), sb = intr(b.sensors);
    if (!sa.length) {
      if (a.sensorsKnown) return { score: 0, why: ['The source relies on no force, tactile or LiDAR input, so there is nothing to lose on transfer.', cam] };
      return { score: null, why: ['Built-in sensors of ' + a.name + ' are not fully known, so sensing is not scored.', cam] };
    }
    if (!b.sensorsKnown) return { score: null, why: ['The source uses ' + sa.join(', ') + ' input, but the target sensor list is not fully known, so sensing is not scored.', cam] };
    var miss = sa.filter(function (x) { return sb.indexOf(x) < 0; });
    var s = Math.round(60 * miss.length / sa.length);
    var why = ['Source built-in sensing: ' + sa.join(', ') + '. Target: ' + (sb.join(', ') || 'none confirmed') + '.'];
    if (miss.length) why.push('Source inputs the target lacks: ' + miss.join(', ') + ' (+' + s + ').');
    else why.push('The target has every built-in sensing type the source uses.');
    why.push('Joint torque and wrist force/torque sensing are grouped as "force". ' + cam);
    return { score: clamp(s), why: why };
  }
  function dyn(a, b) {
    var parts = [], why = [];
    if (a.cat === 'human') { parts.push(60); why.push('A human body and a robot differ in mass, speed, compliance and force limits: base +60.'); }
    if (known(a.hz) && known(b.hz)) {
      var h = Math.min(50, Math.round(25 * Math.abs(Math.log(a.hz / b.hz) / Math.LN2)));
      parts.push(h); why.push('Control or capture rate ' + a.hz + ' Hz vs ' + b.hz + ' Hz: +' + h + '.');
    }
    if (known(a.payload) && known(b.payload)) {
      var p = Math.min(50, Math.round(20 * Math.abs(Math.log(a.payload / b.payload) / Math.LN2)));
      parts.push(p); why.push('Payload ' + a.payload + ' kg vs ' + b.payload + ' kg: +' + p + ' (vendors define payload differently, for example per arm or whole body, so this is rough).');
    }
    if (!parts.length) return { score: null, why: ['Control rate and payload are not known on both sides, so dynamics are not scored.'] };
    var avg = parts.reduce(function (x, y) { return x + y; }, 0) / parts.length;
    return { score: clamp(Math.round(avg)), why: why };
  }
  function eeAxis(a, b) {
    if (a.ee === 'unknown' || b.ee === 'unknown') return { score: null, why: ['End-effector type is not known on one side, so hand and contact is not scored.'] };
    var why = [], s;
    if (a.ee === b.ee) {
      s = 0; why.push('Same end-effector type (' + a.ee + ').');
      if (a.ee === 'hand' && known(a.handDof) && known(b.handDof)) {
        s = Math.min(60, Math.round(50 * Math.abs(Math.log(a.handDof / b.handDof))));
        why.push('Hand DoF ' + a.handDof + ' vs ' + b.handDof + ': +' + s + '.');
      } else if (a.ee === 'hand') why.push('Hand DoF not known on both sides.');
    } else if ((a.ee === 'hand' && b.ee === 'gripper') || (a.ee === 'gripper' && b.ee === 'hand')) {
      s = a.ee === 'hand' ? 70 : 60; why.push(a.ee === 'hand' ? 'Multi-finger hand to parallel gripper: many finger motions have no direct equivalent: +70.' : 'Parallel gripper to multi-finger hand: the hand has extra freedom to control that the data never covered: +60.');
    } else { s = 40; why.push('One side has no end effector listed (' + a.ee + ' vs ' + b.ee + '): an end effector must be chosen and fitted: +40.'); }
    if (a.cat === 'human' && b.ee === 'gripper') { s = Math.max(s, 75); }
    return { score: clamp(s), why: why };
  }

  var APPROACH = {
    ee: function (a, b) {
      if (a.ee === 'hand' && b.ee === 'gripper') return ['Map hands to grasps', 'Extract the wrist pose and grasp opening from the hand data and train a gripper-level policy on end-effector poses, instead of copying finger joints.', 'manip'];
      if (a.ee === 'gripper' && b.ee === 'hand') return ['Add finger control with target data', 'Use the arm-level policy for reach and approach, and collect target-hand data for the grasp phase, or use a grasp planner for the hand.', 'manip'];
      if (a.ee === 'hand' && b.ee === 'hand') return ['Retarget fingertips', 'Retarget by fingertip positions or contact points rather than joint angles, then fine-tune on a small amount of target-hand data.', 'cross'];
      return ['Choose and fit an end effector first', 'The target has no end effector in its listed setup. Pick one that matches the data, then repeat the check with it.', 'manip'];
    },
    kin: function (a, b) {
      if (a.base !== b.base && (b.base === 'legged' || a.base === 'legged')) return ['Split manipulation from locomotion', 'Keep the manipulation policy in end-effector space and let a whole-body controller handle balance and stepping on the legged side.', 'ctrl'];
      if (a.arms !== b.arms) return ['Handle arm count explicitly', 'Train per-arm policies or add a coordination layer so one-arm data can drive one arm of a two-arm robot.', 'cross'];
      return ['Work in end-effector space', 'Express actions as end-effector pose changes and solve inverse kinematics on the target. Joint-level differences then stay inside the controller.', 'cross'];
    },
    act: function () { return ['Use a shared action representation', 'Convert both sides to one representation (for example end-effector delta poses plus gripper width) and map it to joint commands on each robot.', 'cross']; },
    sen: function () { return ['Match the camera views', 'Align camera placement and image size first. Fine-tune the vision part on target images and normalize proprioception per robot.', 'data']; },
    dyn: function () { return ['Fine-tune on target data and match the control rate', 'Resample actions to the target rate, add smoothing, and fine-tune on a small target dataset. Check payload and speed limits before the first real run.', 's2r']; }
  };

  function evaluate(a, b) {
    var r = { src: a, dst: b, axes: [], warnings: [] };
    var res = { kin: kin(a, b), act: act(a, b), sen: sen(a, b), dyn: dyn(a, b), ee: eeAxis(a, b) };
    var wsum = 0, tot = 0, wall = 0, i;
    for (i = 0; i < AXES.length; i++) {
      var ax = AXES[i], x = res[ax.key];
      r.axes.push({ key: ax.key, label: ax.label, weight: ax.w, score: x.score, why: x.why, partial: !!x.partial });
      if (ax.key === 'kin' && x.score === null) { /* excluded from coverage denominator */ } else wall += ax.w;
      if (x.score !== null) { wsum += ax.w; tot += ax.w * x.score; }
    }
    r.overall = wsum ? Math.round(tot / wsum) : null;
    r.coverage = wall ? Math.round(100 * wsum / wall) : 0;
    r.tier = r.overall === null ? 'Not enough data' : r.overall < 25 ? 'Low' : r.overall < 50 ? 'Moderate' : r.overall < 75 ? 'High' : 'Very high';
    var ranked = r.axes.filter(function (x) { return x.score !== null && x.score >= 40; }).sort(function (p, q) { return q.score - p.score; });
    r.blockers = ranked.slice(0, 3).map(function (x) { return x.label + ' (' + x.score + '/100)'; });
    r.approach = [];
    var seen = {};
    if (a.cat === 'human') r.approach.push(['Retarget human motion', 'Extract hand and wrist poses from the video, retarget them to the target body, and use them as action labels. Expect to correct them with a small amount of robot teleoperation data.', 'human']);
    ranked.slice(0, 3).forEach(function (x) {
      var f = APPROACH[x.key]; if (!f || seen[x.key]) return; seen[x.key] = 1; r.approach.push(f(a, b));
    });
    if (!r.approach.length) r.approach.push(['Try direct transfer, then fine-tune', 'The listed gaps are small. Try the source policy as is in simulation or at low speed, then fine-tune on a small target dataset.', 'imit']);
    r.approach = r.approach.map(function (t) { return { title: t[0], text: t[1], guide: GUIDES[t[2]] }; });
    if (r.coverage < 70) r.warnings.push('Only ' + r.coverage + '% of the scoring weight had data on both sides. Treat the result as rough and fill in the unknown fields with the custom option.');
    if (a.conf !== 'manufacturer' || b.conf !== 'manufacturer') r.warnings.push('Some specs come from third-party or typical-setup sources, not the manufacturer. See the spec cards.');
    return r;
  }
  function customRobot(o) {
    function n(v) { v = parseFloat(v); return isNaN(v) ? null : v; }
    var base = ['fixed', 'wheeled', 'legged'].indexOf(o.base) >= 0 ? o.base : 'fixed';
    return { id: 'custom', name: (o.name || 'Custom robot').slice(0, 40), maker: 'you', cat: 'custom', base: base, arms: Math.max(0, Math.min(2, parseInt(o.arms, 10) || 0)), armDof: n(o.armDof), totalDof: n(o.totalDof),
      ee: ['gripper', 'hand', 'none'].indexOf(o.ee) >= 0 ? o.ee : 'unknown', handDof: n(o.handDof), payload: n(o.payload), hz: n(o.hz),
      sensors: (o.sensors || []).filter(function (x) { return ['rgb', 'depth', 'wrist_cam', 'joint_torque', 'ft_sensor', 'tactile', 'lidar'].indexOf(x) >= 0; }), sensorsKnown: !!o.sensorsKnown,
      actions: (o.actions || []).filter(function (x) { return NAMES[x]; }), conf: 'typical', notes: 'Specs entered by you.', src: [] };
  }
  var api = { ROBOTS: ROBOTS, AXES: AXES, GUIDES: GUIDES, evaluate: evaluate, customRobot: customRobot, NAMES: NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GapCheck = api;
})(typeof window !== 'undefined' ? window : globalThis);
