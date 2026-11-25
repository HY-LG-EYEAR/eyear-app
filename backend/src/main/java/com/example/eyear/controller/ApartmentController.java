package com.example.eyear.controller;

import com.example.eyear.service.ApartmentService;
import com.example.eyear.service.ApartmentService.Apartment;
import com.example.eyear.service.ApartmentService.Region;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/apartments")
@RequiredArgsConstructor
public class ApartmentController {
    private final ApartmentService apartments;

    // GET /api/apartments/sidos
    @GetMapping("/sidos")
    public List<Region> sidos() {
        return apartments.sidos();
    }

    // GET /api/apartments/sigungus?sidoCode=11
    @GetMapping("/sigungus")
    public List<Region> sigungus(@RequestParam String sidoCode) {
        return apartments.sigungus(sidoCode);
    }

    // GET /api/apartments?sidoCode=11&sigunguCode=11200&q=래미안
    @GetMapping
    public List<Apartment> search(@RequestParam String sidoCode,
                                  @RequestParam String sigunguCode,
                                  @RequestParam(required = false) String q) {
        return apartments.search(sidoCode, sigunguCode, q);
    }
}