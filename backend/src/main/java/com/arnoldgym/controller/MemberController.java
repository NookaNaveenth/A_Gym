package com.arnoldgym.controller;

import com.arnoldgym.dto.*;
import com.arnoldgym.entity.MemberStatus;
import com.arnoldgym.service.MemberService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final MemberService memberService;

    public MemberController(MemberService memberService) {
        this.memberService = memberService;
    }

    @GetMapping("/next-code")
    public ResponseEntity<Map<String, String>> getNextMemberCode() {
        return ResponseEntity.ok(Map.of("nextMemberCode", memberService.previewNextMemberCode()));
    }

    @GetMapping
    public ResponseEntity<List<MemberResponse>> listMembers(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) MemberStatus status) {
        return ResponseEntity.ok(memberService.listMembers(search, status));
    }

    @PostMapping
    public ResponseEntity<MemberResponse> createMember(@Valid @RequestBody MemberRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(memberService.createMember(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<MemberDetailsResponse> getMemberDetails(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.getMemberDetails(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MemberResponse> updateMember(
            @PathVariable Long id,
            @Valid @RequestBody MemberUpdateRequest request) {
        return ResponseEntity.ok(memberService.updateMember(id, request));
    }

    @PostMapping("/{id}/deactivate")
    public ResponseEntity<MemberResponse> deactivateMember(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.deactivateMember(id));
    }

    @PostMapping("/{id}/reactivate")
    public ResponseEntity<MemberResponse> reactivateMember(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.reactivateMember(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMember(@PathVariable Long id) {
        memberService.deleteMember(id);
        return ResponseEntity.noContent().build();
    }
}

