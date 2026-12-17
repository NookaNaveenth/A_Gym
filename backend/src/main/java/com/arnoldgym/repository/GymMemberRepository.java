package com.arnoldgym.repository;

import com.arnoldgym.entity.GymMember;
import com.arnoldgym.entity.MemberStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface GymMemberRepository extends JpaRepository<GymMember, Long> {
    List<GymMember> findByStatus(MemberStatus status);
    List<GymMember> findAllByOrderByFullNameAsc();
    long countByStatus(MemberStatus status);

    @Query("SELECT m.memberCode FROM GymMember m")
    List<String> findAllMemberCodes();
}

