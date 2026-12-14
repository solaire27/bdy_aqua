package com.duoc.aquachile.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
// "candidatos_app" y no "candidatos": en el mismo esquema Oracle ya existe la tabla
// Candidatos del taller BDY1103 (la usa PKG_RRHH_SALMONERA).
@Table(name = "candidatos_app")
public class Candidato {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nombre;

    @Column(nullable = false, length = 100)
    private String correo;

    @Column(length = 15)
    private String telefono;

    @Column(name = "cargo_postulacion", length = 100)
    private String cargoPostulacion;

    @Column(name = "familia_cargo", length = 100)
    private String familiaCargo;

    @Column(name = "url_cv", length = 255)
    private String urlCv;

    @Column(nullable = false, unique = true, length = 12)
    private String rut;

    @Column(name = "fecha_nacimiento", nullable = false)
    private LocalDate fechaNacimiento;
}