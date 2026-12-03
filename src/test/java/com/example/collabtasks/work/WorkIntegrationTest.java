package com.example.collabtasks.work;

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
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:work;MODE=PostgreSQL",
    "spring.datasource.username=sa","spring.datasource.password=",
    "spring.flyway.enabled=false","spring.jpa.hibernate.ddl-auto=create-drop",
    "app.jwt.secret=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="
})
@AutoConfigureMockMvc
@Transactional
class WorkIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JwtEncoder encoder;
    UUID owner, member, outsider;
    String workspace, base, project;

    @BeforeEach void setup() throws Exception {
        owner=user("owner"); member=user("member"); outsider=user("outsider");
        workspace=call(post("/api/workspaces"),owner,Map.of("name","Team"),201).get("id").asText();
        call(post("/api/workspaces/"+workspace+"/members"),owner,Map.of("userId",member,"role","MEMBER"),201);
        base="/api/workspaces/"+workspace+"/projects";
        project=call(post(base),owner,Map.of("name","API","description","Backend"),201).get("id").asText();
    }

    @Test void projectCrudAndPermissions() throws Exception {
        call(post(base),member,Map.of("name","Forbidden"),403);
        call(put(base+"/"+project),member,Map.of("name","Forbidden"),403);
        call(delete(base+"/"+project),member,null,403);
        call(get(base+"/"+project),member,null,200);
        call(put(base+"/"+project),owner,Map.of("name","Updated","description","New"),200);
        assertThat(call(get(base),owner,null,200).get("content").get(0).get("name").asText()).isEqualTo("Updated");
        call(post(base+"/"+project+"/tasks"),member,task("One","TODO",member),201);
        call(delete(base+"/"+project),owner,null,204);
        call(get(base+"/"+project),owner,null,404);
        call(get(base+"/"+project+"/tasks"),member,null,404);
    }

    @Test void taskCrudAssignmentAndMemberRemoval() throws Exception {
        String path=base+"/"+project+"/tasks";
        JsonNode created=call(post(path),member,task("Implement","TODO",member),201);
        String id=created.get("id").asText();
        assertThat(created.get("assigneeId").asText()).isEqualTo(member.toString());
        call(put(path+"/"+id),member,task("Implement","IN_PROGRESS",member),200);
        call(put(path+"/"+id),owner,task("Implement","DONE",member),200);
        call(delete("/api/workspaces/"+workspace+"/members/"+member),owner,null,204);
        assertThat(call(get(path+"/"+id),owner,null,200).get("assigneeId").isNull()).isTrue();
        call(get(path+"/"+id),member,null,404);
        call(put(path+"/"+id),owner,task("Reopen","TODO",null),200);
        call(delete(path+"/"+id),owner,null,204);
        call(get(path+"/"+id),owner,null,404);
    }

    @Test void filtersSearchAndPagination() throws Exception {
        String path=base+"/"+project+"/tasks";
        call(post(path),member,task("API 100%","TODO",member),201);
        call(post(path),member,task("API other","DONE",null),201);
        JsonNode page=call(get(path).param("status","TODO").param("priority","HIGH")
                .param("assigneeId",member.toString()).param("q","100%").param("size","1"),owner,null,200);
        assertThat(page.get("totalElements").asInt()).isEqualTo(1);
        assertThat(page.get("content").get(0).get("title").asText()).isEqualTo("API 100%");
        assertThat(call(get(path).param("q","api"),owner,null,200).get("totalElements").asInt()).isEqualTo(2);
        assertThat(call(get(path).param("page","1").param("size","1"),owner,null,200).get("content").size()).isEqualTo(1);
        assertThat(call(get(path).param("page","99"),owner,null,200).get("content").size()).isZero();
    }

    @Test void rejectsInvalidInputsAndCrossWorkspacePaths() throws Exception {
        String path=base+"/"+project+"/tasks";
        call(post(path),owner,task("Invalid","TODO",outsider),400);
        call(post(path),owner,task("Invalid","UNKNOWN",null),400);
        call(post(path),owner,task(" ","TODO",null),400);
        call(get(path).param("size","101"),owner,null,400);
        call(get(base).param("page","-1"),owner,null,400);
        String id=call(post(path),member,task("Secret","TODO",null),201).get("id").asText();
        call(get(path+"/"+id),outsider,null,404);
        call(put(path+"/"+id),outsider,task("hacked","DONE",null),404);
        call(delete(path+"/"+id),outsider,null,404);
        String other=call(post(base),owner,Map.of("name","Other"),201).get("id").asText();
        call(get(base+"/"+other+"/tasks/"+id),owner,null,404);
        call(delete(base+"/"+other+"/tasks/"+id),owner,null,404);
        String otherWorkspace=call(post("/api/workspaces"),owner,Map.of("name","Other Team"),201).get("id").asText();
        call(get("/api/workspaces/"+otherWorkspace+"/projects/"+project),owner,null,404);
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
    }

    private Map<String,Object> task(String title,String status,UUID assignee) {
        Map<String,Object> data=new HashMap<>();
        data.put("title",title); data.put("status",status); data.put("priority","HIGH");
        data.put("assigneeId",assignee); data.put("dueAt","2027-01-01T00:00:00Z");
        return data;
    }
    private UUID user(String name) throws Exception {
        String result=mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email",name+"@example.com","displayName",name,"password","correct-password"))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(json.readTree(result).get("id").asText());
    }
    private JsonNode call(MockHttpServletRequestBuilder request,UUID actor,Object body,int expected) throws Exception {
        Instant now=Instant.now();
        var claims=JwtClaimsSet.builder().issuer("collab-tasks").subject(actor.toString()).issuedAt(now).expiresAt(now.plusSeconds(3600)).build();
        String token=encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claims)).getTokenValue();
        request.header("Authorization","Bearer "+token);
        if(body!=null)request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        String result=mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
        return result.isBlank()?json.nullNode():json.readTree(result);
    }
}
