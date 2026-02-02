package com.hrms.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "search_history")
public class SearchHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "search_text", nullable = false)
    private String searchText;

    @Column(name = "searched_at")
    private LocalDateTime searchedAt = LocalDateTime.now();

    // Stores active duration in seconds
    @Column(name = "used_time_seconds")
    private Long usedTimeSeconds;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSearchText() { return searchText; }
    public void setSearchText(String searchText) { this.searchText = searchText; }
    public LocalDateTime getSearchedAt() { return searchedAt; }
    public void setSearchedAt(LocalDateTime searchedAt) { this.searchedAt = searchedAt; }
    public Long getUsedTimeSeconds() { return usedTimeSeconds; }
    public void setUsedTimeSeconds(Long usedTimeSeconds) { this.usedTimeSeconds = usedTimeSeconds; }
}