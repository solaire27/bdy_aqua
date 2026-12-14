package com.duoc.aquachile.controller;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SpaRedirectControllerTest {

    @Test
    void redirect_RetornaForwardIndex() {
        SpaRedirectController controller = new SpaRedirectController();
        assertEquals("forward:/index.html", controller.redirect());
    }
}