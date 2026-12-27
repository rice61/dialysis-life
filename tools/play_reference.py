#!/usr/bin/env python3
"""Free terminal play for reference-model validation, not Unity/medical gameplay."""
from reference_model import World, RuleError

w = World()
print("《透析人生》離線規則灰盒（純虛構、非醫療建議）")
print("指令：mode center/patient | assign 0 P01 N01 | visit | ask ID | wait ID | close ID | buy 1 | end | next | show | quit")
while True:
    try:
        print(f"\n第{w.day}遊戲日 | {w.mode} | {'日結算完成' if w.ended else '進行中'}")
        if w.mode == "center":
            print(f"遊戲幣 {w.credits} | 虛構庫存 {w.supplies}")
        for e in w.events.values():
            if w.mode == "center" or e.patient == "P01":
                print(f"{e.event_id} | 虛構角色 {e.patient} | 機位{e.station+1} | {e.status}")
        parts = input("> ").strip().split()
        if not parts: continue
        cmd, *args = parts
        if cmd == "quit": break
        if cmd == "mode": w.switch(*args)
        elif cmd == "assign": print(w.assign(int(args[0]),*args[1:]))
        elif cmd == "visit": print(w.patient_visit())
        elif cmd == "ask": w.ask_support(*args)
        elif cmd == "wait": w.npc_update(*args)
        elif cmd == "close": w.close(*args)
        elif cmd == "buy": w.purchase(int(args[0]))
        elif cmd == "end": w.finish_day()
        elif cmd == "next": w.next_day()
        elif cmd == "show": pass
        else: print("未知指令")
    except EOFError:
        break
    except (RuleError,ValueError,TypeError,IndexError) as err:
        print("遊戲規則：",err)
