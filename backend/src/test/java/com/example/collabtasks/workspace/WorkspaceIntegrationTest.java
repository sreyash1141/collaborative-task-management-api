package com.example.collabtasks.workspace;

import com.fasterxml.jackson.databind.*;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:workspace;MODE=PostgreSQL",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.jwt.secret=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="
})
@AutoConfigureMockMvc
@Transactional
class WorkspaceIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JwtEncoder encoder;
    UUID owner, admin, member, outsider;
    UUID workspace;

    @BeforeEach void setup() throws Exception {
        owner = user("owner"); admin = user("admin"); member = user("member"); outsider = user("outsider");
        workspace = UUID.fromString(call(post("/api/workspaces"), owner, Map.of("name", " Team "), 201).get("id").asText());
    }

    @Test void createsOwnerMembershipAndHidesOtherWorkspaces() throws Exception {
        call(get("/api/workspaces/" + workspace), owner, null, 200);
        mvc.perform(auth(get("/api/workspaces"), owner)).andExpect(jsonPath("$[0].name").value("Team"));
        mvc.perform(auth(get("/api/workspaces"), outsider)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(auth(get("/api/workspaces/" + workspace + "/members"), owner))
                .andExpect(jsonPath("$[0].userId").value(owner.toString()))
                .andExpect(jsonPath("$[0].role").value("OWNER"));
        call(get("/api/workspaces/" + workspace), outsider, null, 404);
        call(get("/api/workspaces/" + workspace + "/members"), outsider, null, 404);
        call(patch("/api/workspaces/" + workspace), outsider, Map.of("name", "hacked"), 404);
        call(post("/api/workspaces/" + workspace + "/members"), outsider, Map.of("userId", outsider, "role", "ADMIN"), 404);
        mvc.perform(get("/api/workspaces")).andExpect(status().isUnauthorized());
    }

    @Test void ownerManagesRolesAndOwnerCannotBeChangedOrRemoved() throws Exception {
        add(owner, admin, "ADMIN", 201);
        add(owner, member, "MEMBER", 201);
        call(patch(path(member)), owner, Map.of("role", "ADMIN"), 200);
        call(patch(path(member)), owner, Map.of("role", "MEMBER"), 200);
        call(patch(path(owner)), owner, Map.of("role", "MEMBER"), 403);
        call(delete(path(owner)), owner, null, 403);
        call(patch(path(member)), owner, Map.of("role", "OWNER"), 403);
        add(owner, outsider, "OWNER", 403);
        add(owner, member, "MEMBER", 409);
        call(delete(path(member)), owner, null, 204);
        call(get("/api/workspaces/" + workspace), member, null, 404);
    }

    @Test void adminCannotEscalateAndMembersCannotManageOthers() throws Exception {
        add(owner, admin, "ADMIN", 201);
        add(owner, member, "MEMBER", 201);
        call(patch("/api/workspaces/" + workspace), admin, Map.of("name", "Renamed"), 200);
        add(admin, outsider, "ADMIN", 403);
        call(patch(path(admin)), admin, Map.of("role", "OWNER"), 403);
        call(patch(path(member)), admin, Map.of("role", "ADMIN"), 403);
        call(delete(path(owner)), admin, null, 403);
        call(patch("/api/workspaces/" + workspace), member, Map.of("name", "hacked"), 403);
        add(member, outsider, "MEMBER", 403);
        call(delete(path(admin)), member, null, 403);
        add(admin, outsider, "MEMBER", 201);
        call(delete(path(outsider)), admin, null, 204);
        call(delete(path(member)), member, null, 204);
        call(get("/api/workspaces/" + workspace), member, null, 404);
    }

    @Test void validatesRequestsAndScopesMembershipToWorkspace() throws Exception {
        call(post("/api/workspaces"), owner, Map.of("name", " "), 400);
        call(post("/api/workspaces/" + workspace + "/members"), owner, Map.of("role", "MEMBER"), 400);
        add(owner, UUID.randomUUID(), "MEMBER", 404);
        add(owner, outsider, "UNKNOWN", 400);
        UUID other = UUID.fromString(call(post("/api/workspaces"), outsider, Map.of("name", "Other"), 201).get("id").asText());
        add(owner, member, "MEMBER", 201);
        call(get("/api/workspaces/" + other), member, null, 404);
        call(delete("/api/workspaces/" + other + "/members/" + outsider), owner, null, 404);
    }

    private String path(UUID user) { return "/api/workspaces/" + workspace + "/members/" + user; }
    private void add(UUID actor, UUID user, String role, int expected) throws Exception {
        call(post("/api/workspaces/" + workspace + "/members"), actor, Map.of("userId", user, "role", role), expected);
    }

    private UUID user(String name) throws Exception {
        String result = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", name + "@example.com", "displayName", name, "password", "correct-password"))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(json.readTree(result).get("id").asText());
    }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder request, UUID actor) {
        var now = Instant.now();
        var claims = JwtClaimsSet.builder().issuer("collab-tasks").subject(actor.toString())
                .issuedAt(now).expiresAt(now.plusSeconds(3600)).build();
        String token = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return request.header("Authorization", "Bearer " + token);
    }

    private JsonNode call(MockHttpServletRequestBuilder request, UUID actor, Object body, int expected) throws Exception {
        auth(request, actor);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        String result = mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
        return result.isBlank() ? json.nullNode() : json.readTree(result);
    }
}
