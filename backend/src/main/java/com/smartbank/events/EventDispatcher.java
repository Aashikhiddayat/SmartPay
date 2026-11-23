package com.smartbank.events;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/** A small event system: services publish events and listeners react independently. */
public final class EventDispatcher {
    private final List<EventListener<TransactionCompletedEvent>> transactionListeners = new CopyOnWriteArrayList<>();
    public void register(EventListener<TransactionCompletedEvent> listener) { transactionListeners.add(listener); }
    public void publish(TransactionCompletedEvent event) { transactionListeners.forEach(listener -> listener.onEvent(event)); }
}
