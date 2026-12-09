"""Snowboard length recommendation.

A rule-of-thumb model: start at roughly chin height (~88% of body height),
correct for weight relative to height, then adjust for riding style and
skill level. Riders with large boots get a wide board to avoid toe drag.
"""

from dataclasses import dataclass
from typing import Literal

RidingStyle = Literal["freestyle", "all_mountain", "freeride", "powder"]
SkillLevel = Literal["beginner", "intermediate", "advanced", "expert"]

STYLE_ADJUSTMENT_CM = {"freestyle": -3, "all_mountain": 0, "freeride": 3, "powder": 4}
SKILL_ADJUSTMENT_CM = {"beginner": -3, "intermediate": 0, "advanced": 1, "expert": 2}
MAX_WEIGHT_ADJUSTMENT_CM = 6
WIDE_BOARD_MIN_BOOT_SIZE_EU = 44.5
RANGE_CM = 3


@dataclass(frozen=True)
class SizeRecommendation:
    ideal_length_cm: int
    min_length_cm: int
    max_length_cm: int
    wide_recommended: bool


def recommend_size(
    height_cm: float,
    weight_kg: float,
    riding_style: RidingStyle = "all_mountain",
    skill_level: SkillLevel = "intermediate",
    boot_size_eu: float | None = None,
) -> SizeRecommendation:
    length = height_cm * 0.88

    reference_weight_kg = height_cm - 105
    weight_adjustment = (weight_kg - reference_weight_kg) * 0.4
    length += max(-MAX_WEIGHT_ADJUSTMENT_CM, min(MAX_WEIGHT_ADJUSTMENT_CM, weight_adjustment))

    length += STYLE_ADJUSTMENT_CM[riding_style] + SKILL_ADJUSTMENT_CM[skill_level]
    ideal = round(length)

    return SizeRecommendation(
        ideal_length_cm=ideal,
        min_length_cm=ideal - RANGE_CM,
        max_length_cm=ideal + RANGE_CM,
        wide_recommended=boot_size_eu is not None and boot_size_eu >= WIDE_BOARD_MIN_BOOT_SIZE_EU,
    )
