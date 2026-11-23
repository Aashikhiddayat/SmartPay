package com.smartbank.events;

import java.time.Instant;

public record TransactionCompletedEvent(long customerId, String reference, String message,
                                        Instant occurredAt) implements ApplicationEvent { }
