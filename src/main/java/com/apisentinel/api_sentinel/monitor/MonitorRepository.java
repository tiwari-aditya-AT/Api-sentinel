package com.apisentinel.api_sentinel.monitor;


import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MonitorRepository extends JpaRepository<Monitor, Long> {

    List<Monitor> findAllByOwner_EmailOrderByIdDesc(String email);

    Optional<Monitor> findByIdAndOwner_Email(Long id, String email);

    boolean existsByIdAndOwner_Email(Long id, String email);

    List<Monitor> findByActiveTrue();
}
