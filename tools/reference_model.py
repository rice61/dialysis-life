"""Independent, offline reference rules for the non-clinical graybox.
All quantities are fictional game values; this is NOT a medical simulator.
"""
from dataclasses import dataclass, field

class RuleError(Exception):
    pass

@dataclass
class Event:
    event_id: str
    station: int
    patient: str
    staff: str
    status: str = "waiting"
    rewarded: bool = False

@dataclass
class World:
    day: int = 1
    mode: str = "center"
    credits: int = 1200
    supplies: int = 24
    started: bool = False
    ended: bool = False
    events: dict = field(default_factory=dict)
    station_counts: list = field(default_factory=lambda: [0,0,0,0])
    staff_ids: tuple = ("N01", "N02")
    next_serial: int = 1

    def switch(self, mode):
        if mode not in ("center", "patient"):
            raise RuleError("Unknown mode")
        if self.started and not self.ended:
            raise RuleError("Switch only before or after the day")
        self.mode = mode

    def _active(self):
        return [e for e in self.events.values() if e.status != "closed"]

    def _open(self, station, patient, staff):
        if self.ended or not 0 <= station < 4:
            raise RuleError("Station unavailable")
        if self.supplies <= 0:
            raise RuleError("Fictional supply unavailable; coordinate support")
        if staff not in self.staff_ids:
            raise RuleError("Invalid support assignment")
        if self.station_counts[station] >= 2:
            raise RuleError("Station has no further game slots")
        for e in self._active():
            if station == e.station or staff == e.staff or patient == e.patient:
                raise RuleError("Active allocation conflict")
        if not isinstance(patient, str) or patient not in [f"P{i:02}" for i in range(1,9)]:
            raise RuleError("Fictional patient not in roster")
        event_id = f"D{self.day:02}-{self.next_serial:02}"
        event = Event(event_id, station, patient, staff)
        self.events[event_id] = event
        self.next_serial += 1
        self.station_counts[station] += 1
        self.supplies -= 1
        self.started = True
        return event_id

    def assign(self, station, patient, staff):
        if self.mode != "center":
            raise RuleError("Center-only action")
        return self._open(station, patient, staff)

    def patient_visit(self):
        if self.mode != "patient" or self.started:
            raise RuleError("Patient visit not available")
        return self._open(0, "P01", "N01")

    def _get(self, event_id):
        if event_id not in self.events:
            raise RuleError("Unknown event")
        event = self.events[event_id]
        if self.mode == "patient" and event.patient != "P01":
            raise RuleError("Patient can view own narrative only")
        return event

    def ask_support(self, event_id):
        e = self._get(event_id)
        if e.status != "waiting":
            raise RuleError("Not waiting")
        e.status = "referred"

    def npc_update(self, event_id):
        e = self._get(event_id)
        if e.status != "referred":
            raise RuleError("Refer to professional NPC first")
        e.status = "resolved"

    def close(self, event_id):
        e = self._get(event_id)
        if e.status == "closed" and e.rewarded:
            return False
        if e.status != "resolved":
            raise RuleError("Unresolved event blocks closure")
        e.status = "closed"
        if not e.rewarded:
            self.credits += 100
            e.rewarded = True
        return True

    def purchase(self, count):
        if self.mode != "center" or self.ended or type(count) is not int or count <= 0:
            raise RuleError("Purchase unavailable")
        if self.supplies + count > 40 or self.credits < count * 18:
            raise RuleError("Capacity or funds insufficient")
        self.supplies += count
        self.credits -= count * 18

    def finish_day(self):
        if self.ended:
            return False
        if not self.started or self._active():
            raise RuleError("Complete and record all events first")
        self.credits -= 330
        self.ended = True
        return True

    def next_day(self):
        if not self.ended or self.day >= 7:
            raise RuleError("Day cannot advance")
        self.day += 1
        self.started = self.ended = False
        self.events.clear()
        self.station_counts = [0,0,0,0]
        self.next_serial = 1

def weighted_score(values, safety_ok):
    """Pure management score, never a medical or patient-health score."""
    if not safety_ok:
        return None
    if len(values) != 5 or any(not 0 <= v <= 100 for v in values):
        raise RuleError("Invalid game score")
    return sum(v*w for v,w in zip(values,(40,20,20,10,10))) / 100
