import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from reference_model import World, RuleError, weighted_score

def complete(w, station=0, patient="P01", staff="N01"):
    e = w.assign(station,patient,staff)
    w.ask_support(e)
    w.npc_update(e)
    w.close(e)
    return e

class ReferenceTests(unittest.TestCase):
    def setUp(self):
        self.w = World()

    def test_center_flow(self):
        e=complete(self.w)
        self.assertEqual(self.w.events[e].status,"closed")
        self.assertEqual((self.w.credits,self.w.supplies),(1300,23))
    def test_patient_flow(self):
        w=self.w; w.switch("patient"); e=w.patient_visit()
        with self.assertRaises(RuleError): w.assign(1,"P02","N02")
        w.ask_support(e); w.npc_update(e); w.close(e)
        self.assertTrue(w.finish_day())
    def test_invalid_roster(self):
        with self.assertRaises(RuleError): self.w.assign(0,"real", "N01")
    def test_station_conflict(self):
        self.w.assign(0,"P01","N01")
        with self.assertRaises(RuleError): self.w.assign(0,"P02","N02")
    def test_staff_conflict(self):
        self.w.assign(0,"P01","N01")
        with self.assertRaises(RuleError): self.w.assign(1,"P02","N01")
    def test_patient_conflict(self):
        self.w.assign(0,"P01","N01")
        with self.assertRaises(RuleError): self.w.assign(1,"P01","N02")
    def test_unqualified(self):
        with self.assertRaises(RuleError): self.w.assign(0,"P01","ADMIN")
    def test_unresolved_blocks(self):
        e=self.w.assign(0,"P01","N01")
        with self.assertRaises(RuleError): self.w.close(e)
        with self.assertRaises(RuleError): self.w.finish_day()
    def test_no_skip_referral(self):
        e=self.w.assign(0,"P01","N01")
        with self.assertRaises(RuleError): self.w.npc_update(e)
    def test_idempotent(self):
        e=complete(self.w)
        self.assertFalse(self.w.close(e)); self.assertEqual(self.w.credits,1300)
        self.w.finish_day(); self.assertFalse(self.w.finish_day()); self.assertEqual(self.w.credits,970)
    def test_no_stock(self):
        self.w.supplies=0
        with self.assertRaises(RuleError): self.w.assign(0,"P01","N01")
        self.assertEqual(len(self.w.events),0)
    def test_mode_switch(self):
        e=self.w.assign(0,"P01","N01")
        with self.assertRaises(RuleError): self.w.switch("patient")
        self.w.ask_support(e); self.w.npc_update(e); self.w.close(e); self.w.finish_day()
        self.w.switch("patient"); self.w.next_day()
        self.assertEqual(self.w.mode,"patient")
        self.assertEqual(len(self.w.events),0)
    def test_two_slots(self):
        complete(self.w); complete(self.w,patient="P02")
        with self.assertRaises(RuleError): self.w.assign(0,"P03","N01")
    def test_purchase(self):
        self.w.purchase(6); self.assertEqual((self.w.credits,self.w.supplies),(1092,30))
        with self.assertRaises(RuleError): self.w.purchase(11)
    def test_7_day_economy(self):
        w=self.w
        for day in range(1,8):
            for i in range(6): complete(w,i%4,f"P{i+1:02}")
            w.purchase(6); w.finish_day()
            if day<7: w.next_day()
        self.assertEqual((w.credits,w.supplies),(2334,24))
        with self.assertRaises(RuleError): w.next_day()
    def test_safety_gate(self):
        self.assertIsNone(weighted_score([100]*5,False))
        self.assertEqual(weighted_score([80,70,90,60,80],True),78)
    def test_patient_cannot_purchase(self):
        self.w.switch("patient")
        with self.assertRaises(RuleError): self.w.purchase(1)

if __name__=="__main__":
    unittest.main()
