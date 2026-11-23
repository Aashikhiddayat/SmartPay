package com.smartbank.events;

/** Database notification storage will be connected in the notification phase. */
public final class NotificationListener implements EventListener<TransactionCompletedEvent> {
    @Override public void onEvent(TransactionCompletedEvent event) {
        System.out.println("Notification queued for customer " + event.customerId() + ": " + event.message());
    }
}
