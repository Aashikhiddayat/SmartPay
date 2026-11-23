package com.smartbank.rewards;

/** Factory centralises category-to-strategy selection instead of a controller if/else chain. */
public final class RewardStrategyFactory {
    private RewardStrategyFactory() { }
    public static CashbackStrategy forCategory(String category) {
        return switch (category == null ? "OTHER" : category.toUpperCase()) {
            case "FOOD" -> new FoodRewardStrategy();
            case "SHOPPING" -> new ShoppingRewardStrategy();
            case "TRAVEL" -> new TravelRewardStrategy();
            case "FUEL" -> new FuelRewardStrategy();
            case "ENTERTAINMENT" -> new EntertainmentRewardStrategy();
            case "HEALTHCARE" -> new HealthcareRewardStrategy();
            default -> new OtherRewardStrategy();
        };
    }
}
