# Backend Extension Guide

To fully support the In-App Browser features (History deletion, Active Time tracking), you need to update your Spring Boot backend.

## 1. Update Entity (`SearchHistory.java`)
Add the `usedTimeSeconds` field to store how long the site was **actively** viewed.

```java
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

    // NEW FIELD: Store duration in seconds (Active Time)
    @Column(name = "used_time_seconds")
    private Long usedTimeSeconds;

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getSearchText() { return searchText; }
    public void setSearchText(String searchText) { this.searchText = searchText; }

    public LocalDateTime getSearchedAt() { return searchedAt; }
    public void setSearchedAt(LocalDateTime searchedAt) { this.searchedAt = searchedAt; }

    public Long getUsedTimeSeconds() { return usedTimeSeconds; }
    public void setUsedTimeSeconds(Long usedTimeSeconds) { this.usedTimeSeconds = usedTimeSeconds; }
}
```

## 2. Update Controller (`SearchHistoryController.java`)
Add endpoints to **delete by ID** and **update duration**.
Note: The wrapper app sends the **Total Active Duration** for the session.
If you want to support "adding" time for revisits across *different* sessions to the same URL, you would need complex aggregation logic.
For this guide, we assume each "Search/Visit" is a unique session, and we update its specific duration.

```java
package com.hrms.backend.controller;

import com.hrms.backend.entity.SearchHistory;
import com.hrms.backend.repository.SearchHistoryRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/history")
@CrossOrigin("*") // Allow React
public class SearchHistoryController {

    private final SearchHistoryRepository repo;

    public SearchHistoryController(SearchHistoryRepository repo) {
        this.repo = repo;
    }

    // Save a search (Create new)
    @PostMapping
    public SearchHistory save(@RequestBody SearchHistory history) {
        history.setSearchedAt(java.time.LocalDateTime.now());
        return repo.save(history);
    }

    // Get all history
    @GetMapping
    public List<SearchHistory> getAll() {
        // Return latest first
        return repo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "searchedAt"));
    }

    // NEW: Delete specific history by ID
    @DeleteMapping("/{id}")
    public void deleteById(@PathVariable Long id) {
        repo.deleteById(id);
    }

    /**
     * Updates the duration for a specific history record.
     * The frontend sends the Total Active Time (seconds) for this session.
     * We simply overwrite the existing value.
     */
    @PutMapping("/{id}/duration")
    public void updateDuration(@PathVariable Long id, @RequestBody Long seconds) {
        Optional<SearchHistory> historyOpt = repo.findById(id);
        if (historyOpt.isPresent()) {
            SearchHistory h = historyOpt.get();
            // If you wanted to ADD to existing time (for revisits), you could do:
            // h.setUsedTimeSeconds((h.getUsedTimeSeconds() == null ? 0 : h.getUsedTimeSeconds()) + seconds);
            // But since Frontend sends Total, we SET it:
            h.setUsedTimeSeconds(seconds);
            repo.save(h);
        }
    }

    // Delete all history
    @DeleteMapping
    public void deleteAll() {
        repo.deleteAll();
    }
}
```

## 3. Resume Frontend Development
The frontend code is now updated to track only **Active** time (pauses when you switch tabs or minimize).
It sends updates to the `updateDuration` endpoint.
