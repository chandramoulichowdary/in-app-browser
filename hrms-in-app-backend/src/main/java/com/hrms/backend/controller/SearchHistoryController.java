package com.hrms.backend.controller;

import com.hrms.backend.entity.SearchHistory;
import com.hrms.backend.repository.SearchHistoryRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/history")
@CrossOrigin("*") // IMPORTANT: Allows the React app to connect
public class SearchHistoryController {

    private final SearchHistoryRepository repo;

    public SearchHistoryController(SearchHistoryRepository repo) {
        this.repo = repo;
    }

    // Save a new search
    @PostMapping
    public SearchHistory save(@RequestBody SearchHistory history) {
        history.setSearchedAt(java.time.LocalDateTime.now());
        return repo.save(history);
    }

    // Get all history (Latest first)
    @GetMapping
    public List<SearchHistory> getAll() {
        return repo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "searchedAt"));
    }

    // Update duration (Called by frontend when tab closes/navigates)
    @PutMapping("/{id}/duration")
    public void updateDuration(@PathVariable Long id, @RequestBody Long seconds) {
        Optional<SearchHistory> historyOpt = repo.findById(id);
        if (historyOpt.isPresent()) {
            SearchHistory h = historyOpt.get();
            h.setUsedTimeSeconds(seconds);
            repo.save(h);
        }
    }

    // Delete history item
    @DeleteMapping("/{id}")
    public void deleteById(@PathVariable Long id) {
        repo.deleteById(id);
    }
}