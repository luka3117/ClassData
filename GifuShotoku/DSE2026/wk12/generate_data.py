"""Reproduce the synthetic Week 12 CSV (standard library only)."""
import csv
import math
from pathlib import Path

seed = 20261212
def u():
    global seed
    seed = (1664525 * seed + 1013904223) % (2**32)
    return (seed + 0.5) / 2**32

def normal():
    return math.sqrt(-2 * math.log(u())) * math.cos(2 * math.pi * u())

def clamp(x, a, b):
    return min(b, max(a, x))

def main():
    path = Path(__file__).with_name("wk12_homework_data_2026.csv")
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["ID", "SleepHours", "StudyTime", "SmartphoneHours", "FatigueScore"])
        for i in range(1, 101):
            s = clamp(7 + normal(), 4, 10)
            t = clamp(-1.4 * math.log(u()) + .3, .1, 7)
            p = clamp(3.5 + normal() + (4 if i % 15 == 0 else 0), .5, 11)
            fatigue = clamp(math.floor(15 - 2 * (s - 7) + 3 * normal() + .5), 0, 30)
            w.writerow([i, f"{s:.1f}", f"{t:.1f}", f"{p:.1f}", fatigue])

if __name__ == "__main__":
    main()
