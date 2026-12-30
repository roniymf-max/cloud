"""Animation clips (shared by every character). Conventions: see make_human.py."""
import bpy
import math

FPS = 30


def build_clips(rig, H, hip_z, knee_z, stride=1.0):
    BONES = [b.name for b in rig.pose.bones]
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
    rig.animation_data_create()
    bpy.context.scene.render.fps = FPS


    def arms(lf=0.0, la=0.0, le=0.0, rf=0.0, ra=0.0, re=0.0, lh=0.0, rh=0.0, lt=0.0, rt=0.0):
        """f=forward swing, a=abduction(out), e=elbow flex, h=wrist flex, t=upper-arm twist."""
        return {
            "UpperArm_L": (lf, lt, la), "UpperArm_R": (rf, -rt, -ra),
            "LowerArm_L": (le, 0, 0), "LowerArm_R": (re, 0, 0),
            "Hand_L": (lh, 0, 0), "Hand_R": (rh, 0, 0),
        }


    REST_ARMS = arms(0.04, 0.06, 0.12, 0.04, 0.06, 0.12)


    HAS_F = "HandI1_L" in BONES

    def fingers(side, curl, thumb=None, spread=0.0):
        """curl 0 = as modelled (relaxed), 1 = a fist / grip. thumb: (flex, across) or None to follow curl."""
        if not HAS_F:
            return {}
        sg = -1.0 if side == "L" else 1.0
        d = {}
        for k, fn in enumerate("IMRP"):
            sp = spread * (k - 1.5) * 0.12
            for j, amt in enumerate((0.85, 1.05, 0.75)):
                d[f"Hand{fn}{j + 1}_{side}"] = (sp if j == 0 else 0.0, 0.0, sg * curl * amt)
        tf, ta = thumb if thumb is not None else (curl * 0.6, curl * 0.3)
        d[f"HandT1_{side}"] = (ta, 0.0, sg * tf * 0.5)
        d[f"HandT2_{side}"] = (0.0, 0.0, sg * tf * 0.7)
        d[f"HandT3_{side}"] = (0.0, 0.0, sg * tf * 0.6)
        return d

    RELAX = fingers("L", 0.18) | fingers("R", 0.18)

    def pose(*parts, hips_drop=0.0, hips_fwd=0.0):
        d = dict(RELAX)
        for p in parts:
            d.update(p)
        # a forward head tilt is carried mostly by the neck (pivot low at the collar), so the
        # chin swings forward and down instead of sinking back into the throat
        # Looking down is shared like a real body: the eyes take part of it (a runtime gaze key),
        # the upper back rounds a little, the neck leans from its base, the head nods the rest.
        # No single joint bends far, so the throat does not stretch.
        h = d.get("Head", (0.0, 0.0, 0.0))
        if h[0] > 0.0:
            n = d.get("Neck", (0.0, 0.0, 0.0))
            c = d.get("Chest", (0.0, 0.0, 0.0))
            tot = h[0] * 0.80
            d["Chest"] = (c[0] + tot * 0.22, c[1], c[2])
            d["Neck"] = (n[0] + tot * 0.46, n[1], n[2])
            d["Head"] = (tot * 0.32, h[1], h[2])
        return d, (0.0, -hips_drop, hips_fwd)


    def make_clip(name, keys):
        """keys: list of (seconds, (rot_dict, hips_loc))."""
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        for t, (rots, loc) in keys:
            f = 1 + round(t * FPS)
            for bn in BONES:
                pb = rig.pose.bones[bn]
                pb.rotation_euler = rots.get(bn, (0.0, 0.0, 0.0))
                pb.keyframe_insert("rotation_euler", frame=f)
            hips = rig.pose.bones["Hips"]
            hips.location = loc
            hips.keyframe_insert("location", frame=f)
        act.use_fake_user = True
        rig.animation_data.action = None


    def sample(name, length, fn, n=None):
        n = n or max(4, int(length * 8))
        make_clip(name, [(length * k / n, fn(k / n)) for k in range(n + 1)])


    TAU = 2 * math.pi

    # idle: organic asymmetric human weight shift, ribcage breathing & relaxed micro-sway (6 s multi-harmonic loop)
    sample("idle", 6.0, lambda p: pose(
        arms(
            0.05 + 0.025 * math.sin(TAU * p) + 0.012 * math.sin(TAU * p * 2 + 0.7),
            0.075 + 0.014 * math.cos(TAU * p),
            0.16 + 0.03 * math.sin(TAU * p - 0.5),
            0.03 + 0.022 * math.sin(TAU * p + 0.4) - 0.010 * math.cos(TAU * p * 2),
            0.055 - 0.012 * math.cos(TAU * p),
            0.13 + 0.025 * math.sin(TAU * p - 0.3),
            lh=0.04 * math.sin(TAU * p - 0.9),
            rh=-0.035 * math.cos(TAU * p - 0.6),
        ),
        {
            "Hips": (0.0, 0.022 * math.sin(TAU * p), 0.018 * math.sin(TAU * p)),
            "Spine": (0.018 * math.sin(TAU * p * 2), -0.018 * math.sin(TAU * p), -0.014 * math.sin(TAU * p)),
            "Chest": (0.024 * math.sin(TAU * p * 2 - 0.35), -0.012 * math.cos(TAU * p), -0.008 * math.sin(TAU * p)),
            "Neck": (-0.012 * math.sin(TAU * p * 2 - 0.5), 0.025 * math.sin(TAU * p + 0.6), 0.010 * math.cos(TAU * p)),
            "Head": (-0.018 * math.sin(TAU * p * 2 - 0.7), 0.045 * math.sin(TAU * p + 0.9) + 0.02 * math.sin(TAU * p * 2 + 0.2), 0.014 * math.sin(TAU * p + 0.3)),
        },
        hips_drop=0.004 * H * (0.5 - 0.5 * math.cos(TAU * p)),
    ), 24)


    def walk_fn(amp, arm_amp, lean, bob):
        def fn(p):
            s = math.sin(TAU * p)
            c = math.cos(TAU * p)
            # Phase-delayed forearm & wrist follow-through (~0.12 cycle lag behind upper arm!)
            s_arm_lag = math.sin(TAU * (p - 0.12))
            s_wrist_lag = math.sin(TAU * (p - 0.20))
            # Natural knee bend: brief shock-absorption on heel-strike + deep swing-phase lift
            kl = -0.06 - 0.78 * stride * max(0.0, -math.sin(TAU * p + 0.55)) - 0.12 * max(0.0, math.sin(TAU * p - 0.2))
            kr = -0.06 - 0.78 * stride * max(0.0, math.sin(TAU * p + 0.55)) - 0.12 * max(0.0, -math.sin(TAU * p - 0.2))
            # Heel-strike dorsiflexion -> flat stance -> toe-off plantarflexion
            fl = -0.16 * max(0.0, math.sin(TAU * p - 0.35)) + 0.28 * max(0.0, -math.sin(TAU * p + 0.25))
            fr = -0.16 * max(0.0, -math.sin(TAU * p - 0.35)) + 0.28 * max(0.0, math.sin(TAU * p + 0.25))
            return pose(
                arms(
                    -arm_amp * s,
                    0.065,
                    0.22 + 0.22 * max(0.0, -s_arm_lag) + 0.06,
                    arm_amp * s,
                    0.065,
                    0.22 + 0.22 * max(0.0, s_arm_lag) + 0.06,
                    lh=0.10 * s_wrist_lag,
                    rh=-0.10 * s_wrist_lag,
                ),
                {
                    "Hips": (0.015 * abs(s), -0.075 * s, 0.042 * c),
                    "UpperLeg_L": (amp * stride * s, 0.0, 0.015 * c),
                    "UpperLeg_R": (-amp * stride * s, 0.0, -0.015 * c),
                    "LowerLeg_L": (kl, 0, 0),
                    "LowerLeg_R": (kr, 0, 0),
                    "Foot_L": (fl, 0, 0),
                    "Foot_R": (fr, 0, 0),
                    "Spine": (lean + 0.015 * abs(c), 0.055 * s, -0.028 * c),
                    "Chest": (0.02, 0.065 * s, -0.018 * c),
                    "Neck": (-lean * 0.35, -0.025 * s, 0.010 * c),
                    "Head": (-lean * 0.45, -0.035 * s, 0.008 * c),
                },
                hips_drop=bob * H * (0.5 + 0.5 * math.cos(TAU * p * 2.0)),
            )
        return fn


    sample("walk", 1.15, walk_fn(0.42, 0.34, 0.035, 0.015), 24)
    sample("walk_fast", 0.74, walk_fn(0.55, 0.46, 0.11, 0.018), 24)

    # talk: small nods and an open right-hand gesture (2.4 s loop)
    sample("talk", 2.4, lambda p: pose(
        arms(0.05, 0.06, 0.15, 0.35 + 0.1 * math.sin(TAU * p), 0.10, 1.0 + 0.25 * math.sin(TAU * 2 * p), rh=-0.2),
        {"Head": (0.06 * math.sin(TAU * 2 * p), 0.06 * math.sin(TAU * p), 0), "Chest": (0.02, 0.03 * math.sin(TAU * p), 0)}), 16)

    # nod (one-shot)
    make_clip("nod", [
        (0.0, pose(REST_ARMS)),
        (0.3, pose(REST_ARMS, {"Neck": (0.12, 0, 0), "Head": (0.22, 0, 0)})),
        (0.6, pose(REST_ARMS, {"Neck": (0.02, 0, 0), "Head": (0.0, 0, 0)})),
        (0.9, pose(REST_ARMS, {"Neck": (0.10, 0, 0), "Head": (0.18, 0, 0)})),
        (1.3, pose(REST_ARMS)),
    ])

    LOOK_DOWN = pose(arms(0.30, 0.04, 0.55, 0.30, 0.04, 0.55), {"Spine": (0.06, 0, 0), "Chest": (0.10, 0, 0), "Neck": (0.22, 0, 0), "Head": (0.32, 0, 0)})
    make_clip("look_down", [(0.0, pose(REST_ARMS)), (0.6, LOOK_DOWN), (3.0, LOOK_DOWN)])

    make_clip("look_around", [
        (0.0, LOOK_DOWN),
        (0.5, pose(REST_ARMS, {"Neck": (0.05, 0.35, 0), "Head": (0.05, 0.45, 0), "Chest": (0, 0.12, 0)})),
        (1.1, pose(REST_ARMS, {"Neck": (0.05, 0.35, 0), "Head": (0.05, 0.45, 0), "Chest": (0, 0.12, 0)})),
        (1.6, pose(REST_ARMS, {"Neck": (0.05, -0.35, 0), "Head": (0.05, -0.45, 0), "Chest": (0, -0.12, 0)})),
        (2.3, pose(REST_ARMS, {"Neck": (0.05, -0.35, 0), "Head": (0.05, -0.45, 0), "Chest": (0, -0.12, 0)})),
        (2.8, pose(REST_ARMS, {"Neck": (0.08, 0, 0), "Head": (0.12, 0, 0)})),
    ])

    THINK = pose(arms(0.40, -0.12, 1.30, 0.50, -0.06, 2.05, lt=0.55, rt=0.55, rh=-0.15), {"Head": (-0.05, -0.1, 0.12), "Neck": (0.0, 0, 0.05), "Chest": (0.02, 0, 0)})
    make_clip("think", [(0.0, pose(REST_ARMS)), (0.8, THINK), (2.0, pose(THINK[0] | {"Head": (-0.02, 0.05, 0.10)})), (4.0, THINK)])

    # resolve: looks up, small determined nod
    make_clip("resolve", [
        (0.0, THINK),
        (0.8, pose(REST_ARMS, {"Head": (-0.10, 0.25, 0), "Neck": (0, 0.15, 0)})),
        (2.4, pose(REST_ARMS, {"Head": (-0.08, 0.30, 0), "Neck": (0, 0.18, 0)})),
        (3.1, pose(REST_ARMS, {"Head": (0.05, 0.0, 0)})),
        (3.5, pose(REST_ARMS, {"Head": (0.25, 0.0, 0), "Neck": (0.08, 0, 0)})),
        (3.9, pose(REST_ARMS, {"Head": (0.0, 0.0, 0)})),
        (6.0, pose(REST_ARMS, {"Head": (0.02, 0.0, 0)})),
    ])

    # arrange gorengan: both hands at the counter, alternating (2 s loop)
    sample("arrange", 2.0, lambda p: pose(
        arms(0.62 + 0.12 * math.sin(TAU * p), -0.05, 0.75 + 0.15 * math.sin(TAU * p), 0.62 - 0.12 * math.sin(TAU * p), -0.05, 0.75 - 0.15 * math.sin(TAU * p), lh=0.3, rh=0.3),
        {"Spine": (0.06, 0, 0), "Chest": (0.10, 0.05 * math.sin(TAU * p), 0), "Neck": (0.15, 0, 0), "Head": (0.28, 0.08 * math.sin(TAU * p), 0)}), 16)

    GIVE = pose(arms(0.20, 0.05, 0.40, 1.05, -0.12, 0.35, rh=-0.15), {"Chest": (0.10, 0, 0), "Spine": (0.04, 0, 0), "Head": (0.12, 0, 0)})
    make_clip("give", [(0.0, pose(REST_ARMS)), (0.9, GIVE), (3.0, GIVE)])
    GIVE2 = pose(arms(1.0, -0.12, 0.40, 1.0, -0.12, 0.40, lh=-0.15, rh=-0.15), {"Chest": (0.12, 0, 0), "Spine": (0.05, 0, 0), "Head": (0.10, 0, 0)})
    make_clip("give_both", [(0.0, pose(REST_ARMS)), (1.0, GIVE2), (3.0, GIVE2)])

    # drawer: reach down to the drawer, pull it, place something, push (2.6 s)
    REACH = pose(arms(0.05, 0.06, 0.15, 0.55, -0.05, 0.55, rh=0.3), {"Spine": (0.10, 0, 0), "Chest": (0.18, 0, 0), "Neck": (0.15, 0, 0), "Head": (0.35, 0, 0)})
    PULL = pose(arms(0.05, 0.06, 0.15, 0.20, -0.05, 1.20, rh=0.3), {"Spine": (0.08, 0, 0), "Chest": (0.14, 0, 0), "Neck": (0.15, 0, 0), "Head": (0.38, 0, 0)})
    PLACE = pose(arms(0.45, -0.05, 0.75, 0.50, -0.05, 0.60, lh=0.3, rh=0.4), {"Spine": (0.10, 0, 0), "Chest": (0.20, 0, 0), "Neck": (0.18, 0, 0), "Head": (0.40, 0, 0)})
    make_clip("drawer", [(0.0, pose(REST_ARMS)), (0.6, REACH), (1.1, PULL), (1.7, PLACE), (2.3, PLACE), (2.8, REACH), (3.3, pose(REST_ARMS))])
    make_clip("drawer_take", [(0.0, pose(REST_ARMS)), (0.6, REACH), (1.1, PULL), (1.6, REACH), (2.1, pose(arms(0.05, 0.06, 0.15, 0.6, -0.08, 0.9), {"Head": (0.2, 0, 0)}))])

    PAY = pose(arms(0.10, 0.05, 0.25, 0.95, -0.10, 0.45, rh=-0.1), {"Chest": (0.06, 0, 0), "Head": (0.10, 0, 0)})
    make_clip("pay", [(0.0, pose(REST_ARMS)), (0.8, PAY), (3.0, PAY)])
    RECEIVE = pose(arms(0.85, -0.10, 0.70, 0.85, -0.10, 0.70, lh=-0.1, rh=-0.1), {"Chest": (0.08, 0, 0), "Head": (0.15, 0, 0)})
    make_clip("receive", [(0.0, pose(REST_ARMS)), (0.8, RECEIVE), (3.0, RECEIVE)])
    # receive and look at the money in the hands: still, stunned
    STUNNED = pose(arms(0.70, -0.12, 1.10, 0.70, -0.12, 1.10), {"Chest": (0.04, 0, 0), "Neck": (0.10, 0, 0), "Head": (0.25, 0, 0)})
    make_clip("stunned", [(0.0, RECEIVE), (0.8, STUNNED), (2.5, STUNNED), (3.2, pose(STUNNED[0] | {"Head": (0.0, 0, 0), "Neck": (0.0, 0, 0)}))])
    THANK = pose(arms(0.30, -0.05, 0.6, 0.38, -0.12, 1.95, rh=0.1, rt=1.15), {"Chest": (0.12, 0, 0), "Neck": (0.08, 0, 0), "Head": (0.20, 0, 0)})
    make_clip("thank", [(0.0, STUNNED), (0.8, THANK), (3.0, pose(THANK[0] | {"Head": (0.12, 0, 0)}))])

    # carry: left hand holding a bag, otherwise idle-ish; used while standing with groceries
    CARRY = arms(0.04, 0.10, 0.10, 0.04, 0.06, 0.12)

    # worried: hand on the back of the head, scanning (3 s loop)
    sample("worried", 3.0, lambda p: pose(
        arms(0.10, 0.06, 0.20, 0.30, 1.05, 2.30, rh=0.2),
        {"Head": (0.05, 0.30 * math.sin(TAU * p), 0), "Neck": (0.0, 0.12 * math.sin(TAU * p), 0), "Chest": (0.04, 0.06 * math.sin(TAU * p), 0)}), 12)

    # sit on a stool and wait (one-shot down, then loop pose)
    DROP = hip_z - knee_z
    SIT = pose(arms(0.45, 0.02, 0.55, 0.45, 0.02, 0.55, lh=0.2, rh=0.2),
               {"UpperLeg_L": (1.45, 0, 0.05), "UpperLeg_R": (1.45, 0, -0.05), "LowerLeg_L": (-1.45, 0, 0), "LowerLeg_R": (-1.45, 0, 0),
                "Spine": (0.08, 0, 0), "Chest": (0.04, 0, 0), "Head": (-0.02, 0.35, 0)}, hips_drop=DROP * 0.98, hips_fwd=0.02 * H)
    make_clip("sit", [(0.0, pose(REST_ARMS)), (1.0, SIT), (3.0, pose(SIT[0] | {"Head": (0.0, 0.40, 0)}, hips_drop=DROP * 0.98, hips_fwd=0.02 * H))])
    make_clip("stand_up", [(0.0, SIT), (0.4, pose(SIT[0] | {"Spine": (0.35, 0, 0), "Head": (-0.1, 0.1, 0)}, hips_drop=DROP * 0.85, hips_fwd=0.03 * H)), (1.0, pose(REST_ARMS))])

    # ------------------------------------------------------------------
    # seated / office / phone set (Renungan #10)
    # ------------------------------------------------------------------
    SLEGS = {"UpperLeg_L": (1.45, 0, 0.05), "UpperLeg_R": (1.45, 0, -0.05), "LowerLeg_L": (-1.45, 0, 0), "LowerLeg_R": (-1.45, 0, 0)}
    SD = dict(hips_drop=DROP * 0.98, hips_fwd=0.02 * H)

    def seated(armd, body, **kw):
        return pose(armd, SLEGS, body, **(SD | kw))

    SIT_IDLE = lambda p: seated(  # noqa: E731
        arms(0.55, 0.0, 0.95, 0.55, 0.0, 0.95, lh=0.1, rh=0.1),
        {"Spine": (0.06, 0, 0), "Chest": (0.03 + 0.02 * math.sin(TAU * p), 0, 0), "Head": (0.06 - 0.02 * math.sin(TAU * p), 0.03 * math.sin(TAU * p * 0.5), 0)})
    sample("sit_idle", 4.0, SIT_IDLE, 16)
    make_clip("sit_down", [(0.0, pose(REST_ARMS)), (0.9, SIT_IDLE(0.0))])

    # typing at a desk (1.2 s loop): forearms forward, small alternating wrist taps
    sample("sit_type", 1.2, lambda p: seated(
        arms(0.66, -0.04, 1.02, 0.66, -0.04, 1.02, lh=0.10 + 0.07 * max(0, math.sin(TAU * 3 * p)), rh=0.10 + 0.07 * max(0, math.sin(TAU * 3 * p + 2.1)), lt=0.25, rt=0.25),
        {"Spine": (0.05, 0, 0), "Chest": (0.06, 0.02 * math.sin(TAU * p), 0), "Neck": (0.04, 0, 0), "Head": (0.10, 0.03 * math.sin(TAU * p), 0)}), 16)

    # holding a phone with both hands at the chest, looking down at it; thumbs moving
    def phone_pose(p, typing=1.0, head=0.40):
        j = 0.06 * typing
        tap_r = 0.25 + 0.35 * typing * max(0.0, math.sin(TAU * 4 * p))
        tap_l = 0.25 + 0.3 * typing * max(0.0, math.sin(TAU * 4 * p + 2.4))
        w = j * math.sin(TAU * 4 * p)
        # elbows relaxed slightly out and forward, upper arms rolled inward so the forearms rise
        # toward the middle; wrists cocked so the hands run along the phone's sides (found with POSE_TEST)
        hold = {"UpperArm_L": (0.40, 0.45, 0.15), "UpperArm_R": (0.40, -0.45, -0.15), "LowerArm_L": (1.75, 0, 0), "LowerArm_R": (1.75, 0, 0),
                "Hand_L": (0.30 + w, -0.80, 0.40), "Hand_R": (0.30 + j * math.sin(TAU * 4 * p + 1.7), 0.80, -0.40)}
        # fingers wrap round the back of the phone; the thumbs lie over the screen and tap
        return hold | fingers("L", 1.0, (0.30 + tap_l * 0.45, -0.35)) | fingers("R", 1.0, (0.30 + tap_r * 0.45, -0.35)), \
            {"Spine": (0.08, 0, 0), "Chest": (0.10 + 0.012 * math.sin(TAU * p), 0, 0), "Neck": (0.06, 0, 0), "Head": (head * 0.42, 0.02 * math.sin(TAU * p), 0)}
    sample("sit_phone", 1.5, lambda p: seated(*phone_pose(p, 1.0)), 24)
    sample("sit_phone_still", 4.0, lambda p: seated(*phone_pose(p, 0.0, 0.42 + 0.01 * math.sin(TAU * p))), 12)
    sample("stand_phone", 1.5, lambda p: pose(*phone_pose(p, 1.0)), 24)
    sample("stand_phone_still", 4.0, lambda p: pose(*phone_pose(p, 0.0)), 12)

    # writing / pointing at a paper on the table (2.4 s loop)
    sample("sit_write", 2.4, lambda p: seated(
        arms(0.50, 0.0, 1.05, 0.72 + 0.05 * math.sin(TAU * 2 * p), -0.10, 0.95 + 0.08 * math.sin(TAU * 3 * p), lh=0.15, rh=0.35, rt=0.2),
        {"Spine": (0.12, 0, 0), "Chest": (0.16, 0.04 * math.sin(TAU * p), 0), "Neck": (0.18, 0, 0), "Head": (0.32, 0.05 * math.sin(TAU * p), 0)}), 16)
    sample("sit_point", 2.4, lambda p: seated(
        arms(0.50, 0.0, 1.05, 0.95 + 0.05 * math.sin(TAU * p), -0.05, 0.45, lh=0.15, rh=-0.1),
        {"Spine": (0.10, 0, 0), "Chest": (0.12, 0, 0), "Neck": (0.12, 0, 0), "Head": (0.20, 0.08 * math.sin(TAU * p), 0)}), 12)
    sample("sit_talk", 2.4, lambda p: seated(
        arms(0.55, 0.0, 0.95, 0.70 + 0.1 * math.sin(TAU * p), 0.06, 1.3 + 0.2 * math.sin(TAU * 2 * p), lh=0.1, rh=-0.2),
        {"Spine": (0.04, 0, 0), "Chest": (0.04, 0.04 * math.sin(TAU * p), 0), "Head": (0.04 * math.sin(TAU * 2 * p), 0.06 * math.sin(TAU * p), 0)}), 16)

    # waiting alone: shoulders down, head low, hands on a folder
    SIT_WAIT = lambda p: seated(  # noqa: E731
        arms(0.50, -0.06, 1.05, 0.50, -0.06, 1.05, lh=0.12, rh=0.12),
        {"Spine": (0.10, 0, 0), "Chest": (0.14 + 0.015 * math.sin(TAU * p), 0, 0), "Neck": (0.14, 0, 0), "Head": (0.30, 0.02 * math.sin(TAU * p), 0)})
    sample("sit_wait", 4.0, SIT_WAIT, 12)
    make_clip("sit_look_up", [(0.0, SIT_WAIT(0.0)), (0.7, seated(arms(0.50, -0.06, 1.05, 0.50, -0.06, 1.05, lh=0.12, rh=0.12),
                                                                  {"Spine": (0.04, 0, 0), "Chest": (0.04, 0, 0), "Neck": (-0.02, 0, 0), "Head": (-0.12, 0, 0)})),
                              (3.0, seated(arms(0.50, -0.06, 1.05, 0.50, -0.06, 1.05, lh=0.12, rh=0.12),
                                           {"Spine": (0.04, 0, 0), "Chest": (0.04, 0, 0), "Neck": (-0.02, 0, 0), "Head": (-0.08, 0, 0.03)}))])

    # standing up from a chair with resolve
    make_clip("stand_resolve", [
        (0.0, seated(*phone_pose(0.0, 0.0))),
        (0.35, pose(arms(0.5, 0.05, 0.6, 0.5, 0.05, 0.6), {"UpperLeg_L": (0.9, 0, 0.03), "UpperLeg_R": (0.9, 0, -0.03), "LowerLeg_L": (-0.9, 0, 0), "LowerLeg_R": (-0.9, 0, 0),
                                                         "Spine": (0.35, 0, 0), "Head": (-0.15, 0, 0)}, hips_drop=DROP * 0.6, hips_fwd=0.04 * H)),
        (0.9, pose(REST_ARMS, {"Chest": (-0.04, 0, 0), "Head": (-0.06, 0, 0)})),
        (3.0, pose(REST_ARMS, {"Chest": (-0.05, 0, 0), "Head": (-0.04, 0, 0)})),
    ])
    # polite apology: small bow, right hand on the chest
    # palm flat over the heart, fingers together (placement found with POSE_TEST)
    BOW = pose(arms(0.10, 0.05, 0.25, 0.20, 0.0, 2.1, rt=0.9), {"Hand_R": (0.4, 0.0, 0.5)}, fingers("R", 0.08, (0.1, 0.1)), {"Spine": (0.12, 0, 0), "Chest": (0.10, 0, 0), "Neck": (0.08, 0, 0), "Head": (0.18, 0, 0)})
    make_clip("bow", [(0.0, pose(REST_ARMS)), (0.7, BOW), (2.0, BOW), (2.8, pose(BOW[0] | {"Spine": (0.02, 0, 0), "Head": (0.02, 0, 0)}))])

    # boss: leaning on the desk with one hand, talking
    sample("lean_talk", 2.4, lambda p: pose(
        arms(0.05, 0.08, 0.2, 0.55, 0.12, 0.35, rh=0.25),
        {"Spine": (0.12, 0, 0.04), "Chest": (0.10, 0.04 * math.sin(TAU * p), 0), "Head": (0.0 + 0.05 * math.sin(TAU * 2 * p), 0.06 * math.sin(TAU * p), 0)}), 16)
    # surprised: small lean back, eyebrows via morphs on the Three.js side
    make_clip("surprised", [(0.0, pose(REST_ARMS)), (0.35, pose(REST_ARMS, {"Chest": (-0.10, 0, 0), "Head": (-0.15, 0, 0)})), (3.0, pose(REST_ARMS, {"Chest": (-0.06, 0, 0), "Head": (-0.08, 0, 0)}))])

    # run (0.6 s loop) and walking while carrying a box
    sample("run", 0.6, walk_fn(0.78, 0.75, 0.22, 0.028), 16)
    # a crate held by its sides at belly height: palms flat on the side faces, fingers curled under the bottom edge
    BOX_ARMS = arms(0.44, 0.07, 1.22, 0.44, 0.07, 1.22, lh=-0.05, rh=-0.05, lt=-0.1, rt=-0.1) | fingers("L", 0.45, (0.3, 0.1)) | fingers("R", 0.45, (0.3, 0.1))
    _wf = walk_fn(0.36, 0.0, 0.06, 0.010)

    def walk_box(p):
        rots, loc = _wf(p)
        rots = dict(rots)
        rots.update(BOX_ARMS)
        rots["Head"] = (0.22, 0, 0)
        return rots, loc
    sample("walk_box", 1.25, walk_box, 16)

    # wave goodbye (2 s loop)
    sample("wave", 1.2, lambda p: pose(
        arms(0.04, 0.06, 0.12, 0.15, 1.25, 1.45, rt=-1.35 + 0.25 * math.sin(TAU * p)),
        {"Head": (0.0, -0.1, 0.05)}), 8)

    # ------------------------------------------------------------------
    # Renungan #11 (bedroom / phone / office montage)
    # ------------------------------------------------------------------
    # sitting on the bed, back against the headboard, legs stretched out, phone in both hands
    BLEGS = {"UpperLeg_L": (1.42, 0, 0.06), "UpperLeg_R": (1.42, 0, -0.06), "LowerLeg_L": (-0.12, 0, 0), "LowerLeg_R": (-0.18, 0, 0),
             "Foot_L": (-0.25, 0, 0), "Foot_R": (-0.25, 0, 0)}
    BD = dict(hips_drop=hip_z * 0.86, hips_fwd=0.0)

    def bed(p, typing):
        a, b = phone_pose(p, typing, 0.26)
        a = dict(a)
        a["UpperArm_L"] = (0.32, a["UpperArm_L"][1], a["UpperArm_L"][2])
        a["UpperArm_R"] = (0.32, a["UpperArm_R"][1], a["UpperArm_R"][2])
        b = dict(b)
        b.update({"Spine": (-0.28, 0, 0), "Chest": (-0.04, 0, 0), "Neck": (0.18, 0, 0)})
        return pose(a, BLEGS, b, **BD)
    sample("bed_phone", 1.5, lambda p: bed(p, 1.0), 24)
    sample("bed_phone_still", 4.0, lambda p: bed(p, 0.0), 12)

    # sitting on the bed edge, hunched forward over the phone (tense)
    def hunch(p, typing):
        a, b = phone_pose(p, typing, 0.12)
        a = dict(a)
        a["UpperArm_L"] = (0.15, 0.45, 0.15)
        a["UpperArm_R"] = (0.15, -0.45, -0.15)
        a["LowerArm_L"] = (1.55, 0, 0)
        a["LowerArm_R"] = (1.55, 0, 0)
        b = dict(b)
        b.update({"Spine": (0.30, 0, 0), "Chest": (0.22, 0, 0), "Neck": (0.06, 0, 0)})
        return seated(a, b)
    sample("sit_hunch_phone", 1.5, lambda p: hunch(p, 1.0), 24)
    sample("sit_hunch_still", 4.0, lambda p: hunch(p, 0.0), 12)

    # phone lowered to the lap, staring ahead (stunned / thinking)
    LAP = lambda p: seated(  # noqa: E731
        {"UpperArm_L": (0.12, 0.0, -0.18), "UpperArm_R": (0.12, 0.0, 0.18), "LowerArm_L": (1.15, 0, 0), "LowerArm_R": (1.15, 0, 0),
         "Hand_L": (0.2, 0, -0.3), "Hand_R": (0.2, 0, 0.3)} | fingers("L", 0.6) | fingers("R", 0.6),
        {"Spine": (0.04, 0, 0), "Chest": (0.02 + 0.015 * math.sin(TAU * p), 0, 0), "Neck": (0.0, 0, 0), "Head": (0.02, 0.02 * math.sin(TAU * p * 0.5), 0)})
    sample("sit_phone_lap", 4.0, LAP, 12)

    # applause (0.5 s loop)
    sample("clap", 0.5, lambda p: pose(
        arms(0.95, 0.12 - 0.30 * (0.5 + 0.5 * math.cos(TAU * p)), 1.25, 0.95, 0.12 - 0.30 * (0.5 + 0.5 * math.cos(TAU * p)), 1.25) | fingers("L", 0.02) | fingers("R", 0.02),
        {"Head": (0.0, 0, 0), "Chest": (0.02, 0, 0)}), 8)

    # slumped on a seat, elbows on the knees, forehead on the clasped hands (hurt)
    SLUMP = lambda p: seated(  # noqa: E731
        arms(0.55, -0.18, 2.05, 0.55, -0.18, 2.05, lh=0.3, rh=0.3, lt=0.4, rt=0.4) | fingers("L", 1.0) | fingers("R", 1.0),
        {"Spine": (0.38 + 0.01 * math.sin(TAU * p), 0, 0), "Chest": (0.28, 0, 0), "Neck": (0.22, 0, 0), "Head": (0.30, 0, 0)})
    sample("sit_slump", 4.0, SLUMP, 12)

    # tired at the desk late at night: leaning back, hand pressed to the forehead
    sample("sit_tired", 4.0, lambda p: seated(
        arms(0.55, 0.0, 0.95, 1.05, 0.30, 2.25, lh=0.1, rh=0.35, rt=0.3),
        {"Spine": (-0.10, 0, 0), "Chest": (-0.04 + 0.015 * math.sin(TAU * p), 0, 0), "Neck": (-0.06, 0, 0), "Head": (-0.16, 0.10, 0)}), 12)

    # ------------------------------------------------------------------
    # Renungan #12 (Baitul Hikmah): reading a codex held in both hands (placement found with POSE_TEST)
    # ------------------------------------------------------------------
    def read_arms(p=0.0, lift=0.0):
        b = 0.02 * math.sin(TAU * p)
        return {"UpperArm_L": (0.35 + lift + b, 0.40, 0.30), "UpperArm_R": (0.35 + lift + b, -0.40, -0.30),
                "LowerArm_L": (1.45 + lift * 0.6, 0, 0), "LowerArm_R": (1.45 + lift * 0.6, 0, 0),
                "Hand_L": (0.0, 0.10, 0), "Hand_R": (0.0, -0.10, 0)} | fingers("L", 0.35, (0.3, 0.2)) | fingers("R", 0.35, (0.3, 0.2))

    def read_body(p, head=0.34):
        return {"Spine": (0.04, 0, 0), "Chest": (0.05 + 0.012 * math.sin(TAU * p), 0, 0), "Neck": (0.08, 0, 0),
                "Head": (head + 0.02 * math.sin(TAU * p * 0.5), 0.05 * math.sin(TAU * p), 0)}

    sample("stand_read", 4.0, lambda p: pose(read_arms(p), read_body(p)), 12)
    sample("sit_read", 4.0, lambda p: seated(read_arms(p, 0.1), read_body(p, 0.36)), 12)
    # reading, then the head comes up slowly toward the light (one-shot)
    make_clip("sit_read_up", [(0.0, seated(read_arms(0.0, 0.1), read_body(0.0, 0.36))),
                              (1.6, seated(read_arms(0.25, 0.1), read_body(0.25, -0.10))),
                              (4.0, seated(read_arms(0.5, 0.1), read_body(0.5, -0.16)))])
    # walking with the codex held to the chest
    _wb = walk_fn(0.38, 0.0, 0.04, 0.010)

    def walk_book(p):
        rots, loc = _wb(p)
        rots = dict(rots)
        rots.update(read_arms(0.0, 0.25))
        rots["Head"] = (0.10, 0, 0)
        return rots, loc
    sample("walk_book", 1.15, walk_book, 16)
    _rb = walk_fn(0.70, 0.0, 0.20, 0.024)

    def run_book(p):
        rots, loc = _rb(p)
        rots = dict(rots)
        rots.update(read_arms(0.0, 0.45))
        rots["Head"] = (-0.05, 0.08 * math.sin(TAU * p), 0)
        return rots, loc
    sample("run_book", 0.62, run_book, 16)
    # hurrying in a long robe: quick short steps (a real run would push the knees through the jubah)
    _hb = walk_fn(0.44, 0.0, 0.14, 0.014)

    def hurry_book(p):
        rots, loc = _hb(p)
        rots = dict(rots)
        rots.update(read_arms(0.0, 0.40))
        rots["Head"] = (0.0, 0.10 * math.sin(TAU * p), 0)
        return rots, loc
    sample("hurry_book", 0.78, hurry_book, 16)
    # reaching up to a high shelf with the right hand (one-shot, holds at the top)
    REACH_UP = pose(arms(0.04, 0.06, 0.12, 2.55, 0.10, 0.30, rh=-0.2) | fingers("R", 0.35), {"Chest": (-0.06, 0, 0), "Neck": (-0.10, 0, 0), "Head": (-0.22, 0.08, 0)})
    make_clip("reach_up", [(0.0, pose(REST_ARMS)), (1.0, REACH_UP), (3.0, pose(REACH_UP[0] | {"Head": (-0.18, 0.0, 0)}))])
    # writing with a qalam at a low desk while seated: steadier, finer strokes than sit_write
    sample("sit_write_qalam", 2.0, lambda p: seated(
        arms(0.55, 0.0, 1.10, 0.70 + 0.03 * math.sin(TAU * 2 * p), -0.08, 1.05 + 0.05 * math.sin(TAU * 4 * p), lh=0.15, rh=0.40, rt=0.25) | fingers("R", 0.55, (0.6, 0.3)),
        {"Spine": (0.16, 0, 0), "Chest": (0.18, 0.03 * math.sin(TAU * p), 0), "Neck": (0.16, 0, 0), "Head": (0.30, 0.04 * math.sin(TAU * p), 0)}), 16)

    # ------------------------------------------------------------------
    # Tadabbur Ad-Duha: on the ground, hugging the knees; standing up; kneeling; du'a
    # ------------------------------------------------------------------
    GDROP = hip_z - 0.075 * H          # pelvis resting on the ground

    def ground_hug(p, head=0.30, look_up=0.0):
        b = math.sin(TAU * p)
        hug = {"UpperArm_L": (0.62 + 0.01 * b, 0.45, 0.0), "UpperArm_R": (0.62 + 0.01 * b, -0.45, 0.0),
               "LowerArm_L": (0.55, 0, 0), "LowerArm_R": (0.55, 0, 0),
               "Hand_L": (0.10, 0.0, 0.0), "Hand_R": (0.10, 0.0, 0.0)} | fingers("L", 0.55) | fingers("R", 0.55)
        legs = {"UpperLeg_L": (2.45, 0, 0.06), "UpperLeg_R": (2.45, 0, -0.06), "LowerLeg_L": (-1.95, 0, 0), "LowerLeg_R": (-1.95, 0, 0),
                "Foot_L": (-0.45, 0, 0), "Foot_R": (-0.45, 0, 0)}
        hd = head * (1 - look_up) - 0.30 * look_up
        body = {"Spine": (0.30 - 0.12 * look_up, 0, 0), "Chest": (0.16 + 0.015 * b - 0.10 * look_up, 0, 0),
                "Neck": (-0.10 * look_up, 0, 0), "Head": (hd + 0.01 * b, 0.02 * math.sin(TAU * p * 0.5), 0)}
        return pose(hug, legs, body, hips_drop=GDROP, hips_fwd=-0.02 * H)

    sample("ground_hug", 4.0, lambda p: ground_hug(p), 12)
    sample("ground_hug_sky", 4.0, lambda p: ground_hug(p, look_up=1.0), 12)
    make_clip("ground_hug_up", [(0.0, ground_hug(0.0)), (1.6, ground_hug(0.4, look_up=0.6)), (3.0, ground_hug(0.75, look_up=1.0))])
    make_clip("ground_hug_bow", [(0.0, ground_hug(0.0, head=0.30)), (1.4, ground_hug(0.35, head=0.52)), (4.0, ground_hug(1.0, head=0.55))])
    # standing up from the ground: lean over the feet, push up, rise with the chest open and the face lifted
    CROUCH = pose(arms(0.55, 0.10, 0.50, 0.55, 0.10, 0.50, lh=0.2, rh=0.2),
                  {"UpperLeg_L": (2.10, 0, 0.08), "UpperLeg_R": (2.10, 0, -0.08), "LowerLeg_L": (-2.35, 0, 0), "LowerLeg_R": (-2.35, 0, 0),
                   "Foot_L": (0.25, 0, 0), "Foot_R": (0.25, 0, 0), "Spine": (0.45, 0, 0), "Chest": (0.15, 0, 0), "Head": (-0.15, 0, 0)},
                  hips_drop=hip_z - 0.20 * H, hips_fwd=0.05 * H)
    HALF = pose(arms(0.25, 0.08, 0.30, 0.25, 0.08, 0.30),
                {"UpperLeg_L": (0.95, 0, 0.04), "UpperLeg_R": (0.95, 0, -0.04), "LowerLeg_L": (-1.10, 0, 0), "LowerLeg_R": (-1.10, 0, 0),
                 "Foot_L": (0.15, 0, 0), "Foot_R": (0.15, 0, 0), "Spine": (0.30, 0, 0), "Chest": (0.05, 0, 0), "Head": (-0.12, 0, 0)},
                hips_drop=0.16 * H, hips_fwd=0.03 * H)
    OPEN = pose(arms(0.06, 0.10, 0.12, 0.06, 0.10, 0.12), {"Chest": (-0.08, 0, 0), "Neck": (-0.04, 0, 0), "Head": (-0.16, 0, 0)})
    make_clip("ground_stand", [(0.0, ground_hug(0.0, look_up=1.0)), (0.9, CROUCH), (1.8, HALF), (2.7, OPEN),
                               (4.5, pose(OPEN[0] | {"Head": (-0.20, 0.05, 0)}))])
    # standing calmly, face lifted toward the light (loop)
    sample("stand_open", 4.0, lambda p: pose(arms(0.06 + 0.015 * math.sin(TAU * p), 0.10, 0.12, 0.06 + 0.015 * math.sin(TAU * p), 0.10, 0.12),
                                             {"Chest": (-0.06 + 0.015 * math.sin(TAU * p), 0, 0), "Head": (-0.14 - 0.02 * math.sin(TAU * p), 0.04 * math.sin(TAU * p * 0.5), 0)}), 12)
    # kneeling on the right knee (left foot planted)
    KDROP = hip_z - 0.29 * H

    def kneel(armd, head=0.18, spine=0.08):
        return pose(armd, {"UpperLeg_L": (1.50, 0, 0.10), "LowerLeg_L": (-1.50, 0, 0), "Foot_L": (0.0, 0, 0),
                           "UpperLeg_R": (0.05, 0, -0.05), "LowerLeg_R": (-1.55, 0, 0), "Foot_R": (0.9, 0, 0),
                           "Spine": (spine, 0, 0), "Chest": (0.06, 0, 0), "Head": (head, 0, 0)}, hips_drop=KDROP, hips_fwd=0.0)
    # kneel and embrace someone small in front (arms round their back)
    KHUG = {"UpperArm_L": (0.85, 0.20, 0.30), "UpperArm_R": (0.85, -0.20, -0.30), "LowerArm_L": (1.3, 0, 0), "LowerArm_R": (1.3, 0, 0),
            "Hand_L": (0.0, 0.3, 0.0), "Hand_R": (0.0, -0.3, 0.0)} | fingers("L", 0.35) | fingers("R", 0.35)
    make_clip("kneel_hug", [(0.0, kneel(KHUG, 0.10)), (2.0, kneel(KHUG, 0.22, 0.12)), (4.0, kneel(KHUG, 0.16, 0.10))])
    sample("kneel_hug_loop", 4.0, lambda p: kneel(KHUG, 0.18 + 0.03 * math.sin(TAU * p), 0.10 + 0.015 * math.sin(TAU * p)), 12)
    # kneel and hand something to a child / place a bowl (right hand forward, palm up)
    KGIVE = arms(0.35, 0.05, 0.6, 0.95, -0.10, 0.45, lh=0.2, rh=-0.25) | fingers("R", 0.25, (0.2, 0.1))
    make_clip("kneel_give", [(0.0, kneel(arms(0.35, 0.05, 0.6, 0.35, 0.05, 0.6, lh=0.2, rh=0.2), 0.12)), (1.0, kneel(KGIVE, 0.22)), (4.0, kneel(KGIVE, 0.20))])
    # kneel, right hand resting gently on a child's head / shoulder
    KPAT = arms(0.35, 0.05, 0.6, 1.25, -0.15, 0.75, lh=0.2, rh=0.35) | fingers("R", 0.2, (0.15, 0.1))
    sample("kneel_pat", 2.0, lambda p: kneel(KPAT | {"LowerArm_R": (0.75 + 0.06 * math.sin(TAU * p), 0, 0)}, 0.20), 12)
    # a child standing: sad (head low, hands together) and hugging back (arms up round a neck)
    sample("child_sad", 4.0, lambda p: pose(arms(0.30, -0.10, 0.75, 0.30, -0.10, 0.75, lh=0.1, rh=0.1, lt=0.4, rt=0.4),
                                            {"Spine": (0.04, 0, 0), "Chest": (0.08 + 0.015 * math.sin(TAU * p), 0, 0), "Head": (0.40, 0.03 * math.sin(TAU * p * 0.5), 0)}), 12)
    sample("child_hug", 4.0, lambda p: pose({"UpperArm_L": (1.30, 0.50, 0.0), "UpperArm_R": (1.30, -0.50, 0.0), "LowerArm_L": (1.00, 0, 0), "LowerArm_R": (1.00, 0, 0)}
                                            | fingers("L", 0.3) | fingers("R", 0.3),
                                            {"Spine": (0.06, 0, 0), "Chest": (0.06 + 0.015 * math.sin(TAU * p), 0, 0), "Head": (0.10, 0.25, 0.05)}), 12)
    # an old man at the roadside, right palm held out
    sample("ask", 4.0, lambda p: pose(arms(0.08, 0.06, 0.2, 0.60 + 0.02 * math.sin(TAU * p), -0.05, 0.85, rh=-0.55) | fingers("R", 0.1, (0.1, 0.0)),
                                      {"Spine": (0.16, 0, 0), "Chest": (0.10 + 0.015 * math.sin(TAU * p), 0, 0), "Head": (0.12, 0.03 * math.sin(TAU * p * 0.5), 0)}), 12)
    make_clip("ask_receive", [(0.0, pose(arms(0.08, 0.06, 0.2, 0.60, -0.05, 0.85, rh=-0.55), {"Spine": (0.16, 0, 0), "Chest": (0.10, 0, 0), "Head": (0.12, 0, 0)})),
                              (1.0, pose(arms(0.75, -0.10, 0.75, 0.75, -0.10, 0.75, lh=-0.2, rh=-0.2), {"Spine": (0.12, 0, 0), "Chest": (0.08, 0, 0), "Head": (0.04, 0, 0)})),
                              (3.0, pose(arms(0.75, -0.10, 0.80, 0.75, -0.10, 0.80, lh=-0.2, rh=-0.2), {"Spine": (0.12, 0, 0), "Chest": (0.08, 0, 0), "Head": (-0.04, 0, 0)}))])
    # giving with both hands, a small respectful bow (one-shot)
    GIVE2B = pose(arms(0.95, -0.12, 0.45, 0.95, -0.12, 0.45, lh=-0.2, rh=-0.2) | fingers("L", 0.2) | fingers("R", 0.2), {"Spine": (0.10, 0, 0), "Chest": (0.10, 0, 0), "Head": (0.20, 0, 0)})
    make_clip("give_bow", [(0.0, pose(REST_ARMS)), (1.0, GIVE2B), (2.4, GIVE2B), (3.4, pose(arms(0.2, 0.06, 0.3, 0.2, 0.06, 0.3), {"Head": (0.05, 0, 0)}))])
    # du'a: both palms raised in front of the chest, head slightly bowed (loop)
    DUA = lambda p: pose({"UpperArm_L": (0.30, 0.15, 0.15), "UpperArm_R": (0.30, -0.15, -0.15), "LowerArm_L": (1.75 + 0.02 * math.sin(TAU * p), 0, 0),  # noqa: E731
                          "LowerArm_R": (1.75 + 0.02 * math.sin(TAU * p), 0, 0), "Hand_L": (0.2, -1.8, 0.0), "Hand_R": (0.2, 1.8, 0.0)}
                         | fingers("L", 0.12, (0.1, 0.0)) | fingers("R", 0.12, (0.1, 0.0)),
                         {"Chest": (0.02 + 0.012 * math.sin(TAU * p), 0, 0), "Head": (0.16 + 0.015 * math.sin(TAU * p), 0, 0)})
    sample("dua", 4.0, DUA, 12)
    make_clip("dua_in", [(0.0, pose(REST_ARMS)), (1.2, DUA(0.0))])
    # Renungan #13: the same du'a seated (on the mosque veranda edge)
    def dua_arms(p):
        return ({"UpperArm_L": (0.30, 0.15, 0.15), "UpperArm_R": (0.30, -0.15, -0.15), "LowerArm_L": (1.75 + 0.02 * math.sin(TAU * p), 0, 0),
                 "LowerArm_R": (1.75 + 0.02 * math.sin(TAU * p), 0, 0), "Hand_L": (0.2, -1.8, 0.0), "Hand_R": (0.2, 1.8, 0.0)}
                | fingers("L", 0.12, (0.1, 0.0)) | fingers("R", 0.12, (0.1, 0.0)))

    def dua_body(p):
        return {"Spine": (0.05, 0, 0), "Chest": (0.02 + 0.012 * math.sin(TAU * p), 0, 0), "Head": (0.2 + 0.015 * math.sin(TAU * p), 0, 0)}

    sample("sit_dua", 4.0, lambda p: seated(dua_arms(p), dua_body(p)), 12)
    make_clip("sit_dua_in", [(0.0, SIT_IDLE(0.0)), (1.2, seated(dua_arms(0.0), dua_body(0.0)))])

    # ------------------------------------------------------------------
    # Tadabbur Al-Mu'minun 111-114: an old man seated on his heels on a prayer mat
    # ------------------------------------------------------------------
    HDROP = hip_z - 0.165 * H

    def heel(armd, body):
        # knees on the mat, thighs sloping down to them, shins flat along the floor under the body
        legs = {"UpperLeg_L": (1.02, 0, 0.08), "UpperLeg_R": (1.02, 0, -0.08), "LowerLeg_L": (-2.58, 0, 0), "LowerLeg_R": (-2.58, 0, 0),
                "Foot_L": (0.95, 0, 0), "Foot_R": (0.95, 0, 0)}
        return pose(armd, legs, body, hips_drop=HDROP, hips_fwd=-0.035 * H)

    # hands resting on the thighs, palms down, fingers soft
    def lap(p=0.0, cnt=0.0):
        return (arms(0.36, 0.10, 0.55, 0.36, 0.10, 0.55, lh=0.05, rh=0.05, lt=0.1, rt=0.1)
                | fingers("L", 0.22) | fingers("R", 0.28 + cnt * 0.12 * (0.5 + 0.5 * math.sin(TAU * 4 * p)), (0.35 + cnt * 0.2 * math.sin(TAU * 4 * p), 0.2)))

    def heel_body(p, head=0.28, sway=0.0):
        b = math.sin(TAU * p)
        return {"Spine": (0.05 + sway * b, 0, 0), "Chest": (0.03 + 0.012 * b, 0, 0), "Head": (head + 0.012 * b, 0.02 * math.sin(TAU * p * 0.5), 0)}

    sample("heel_dzikr", 4.0, lambda p: heel(lap(p, 1.0), heel_body(p, 0.30)), 16)
    sample("heel_dua", 4.0, lambda p: heel(dua_arms(p), heel_body(p, 0.22)), 12)
    make_clip("heel_dua_in", [(0.0, heel(lap(0.0), heel_body(0.0, 0.30))), (1.4, heel(dua_arms(0.0), heel_body(0.0, 0.22)))])
    # reading the Qur'an on a low stand in front, a gentle forward sway of tilawah
    sample("heel_read", 4.0, lambda p: heel(lap(p) | {"UpperArm_L": (0.55, 0.10, 0.1), "UpperArm_R": (0.55, -0.10, -0.1), "LowerArm_L": (0.85, 0, 0), "LowerArm_R": (0.85, 0, 0)},
                                            heel_body(p, 0.50, 0.025)), 12)
    # face lifted toward the window light
    sample("heel_look_up", 4.0, lambda p: heel(lap(p), heel_body(p, -0.16)), 12)
    make_clip("heel_rise_gaze", [(0.0, heel(lap(0.0), heel_body(0.0, 0.30))), (2.2, heel(lap(0.0), heel_body(0.0, -0.14))), (4.0, heel(lap(0.0), heel_body(0.25, -0.17)))])
