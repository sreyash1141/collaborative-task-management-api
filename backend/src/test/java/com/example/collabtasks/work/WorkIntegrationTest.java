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

    @Test void warRoomIsSharedStableScopedAndFollowsTicketLifecycle() throws Exception {
        String path=base+"/"+project+"/tasks";
        String rooms="/api/workspaces/"+workspace+"/war-rooms";
        JsonNode created=call(post(path),member,task("Incident","TODO",member),201);
        String id=created.get("id").asText();
        String roomId=created.at("/warRoom/id").asText();
        String url=created.at("/warRoom/joinUrl").asText();
        assertThat(url).isEqualTo("https://meet.jit.si/OrbitWarRoom-"+roomId);
        assertThat(call(get(rooms),owner,null,200).get(0).at("/warRoom/joinUrl").asText()).isEqualTo(url);
        assertThat(call(get(rooms),member,null,200).get(0).at("/warRoom/id").asText()).isEqualTo(roomId);
        call(get(rooms),outsider,null,404);
        mvc.perform(get(rooms)).andExpect(status().isUnauthorized());
        JsonNode updated=call(put(path+"/"+id),owner,task("Incident renamed","IN_PROGRESS",member),200);
        assertThat(updated.at("/warRoom/id").asText()).isEqualTo(roomId);
        var lowered=task("Incident","IN_PROGRESS",member);lowered.put("priority","MEDIUM");
        assertThat(call(put(path+"/"+id),owner,lowered,200).at("/warRoom/state").asText()).isEqualTo("INACTIVE");
        assertThat(call(get(rooms),owner,null,200).size()).isZero();
        JsonNode resolved=call(put(path+"/"+id),owner,task("Incident","DONE",member),200);
        assertThat(resolved.at("/warRoom/state").asText()).isEqualTo("RESOLVED");
        assertThat(resolved.at("/warRoom/joinUrl").isNull()).isTrue();
        assertThat(call(get(rooms),member,null,200).size()).isZero();
        assertThat(call(put(path+"/"+id),member,task("Incident reopened","TODO",member),200).at("/warRoom/id").asText()).isEqualTo(roomId);
        call(delete("/api/workspaces/"+workspace+"/members/"+member),owner,null,204);
        call(get(rooms),member,null,404);
        call(delete(path+"/"+id),owner,null,204);
        assertThat(call(get(rooms),owner,null,200).size()).isZero();
    }

    @Test void lowerPriorityAndAlreadyDoneTasksDoNotCreateRoomsUntilEscalated() throws Exception {
        String path=base+"/"+project+"/tasks";
        var low=task("Low priority","TODO",null);low.put("priority","LOW");
        JsonNode created=call(post(path),owner,low,201);
        assertThat(created.get("warRoom").isNull()).isTrue();
        assertThat(call(post(path),owner,task("Already done","DONE",null),201).get("warRoom").isNull()).isTrue();
        JsonNode escalated=call(put(path+"/"+created.get("id").asText()),owner,task("Escalated","TODO",null),200);
        assertThat(escalated.at("/warRoom/state").asText()).isEqualTo("ACTIVE");
    }

    @Test void searchesKeywordsDescriptionsAndTypesAcrossProjectsWithoutLeakingWorkspaces() throws Exception {
        String path=base+"/"+project+"/tasks";
        var incident=task("Payment gateway","TODO",null);
        incident.put("description","Urgent checkout latency 100%");incident.put("ticketType","INCIDENT");
        String id=call(post(path),member,incident,201).get("id").asText();
        String another=call(post(base),owner,Map.of("name","Support"),201).get("id").asText();
        var request=task("Access request","TODO",null);request.put("ticketType","SERVICE_REQUEST");
        call(post(base+"/"+another+"/tasks"),member,request,201);
        String search="/api/workspaces/"+workspace+"/tickets";
        assertThat(call(get(search).param("q","checkout urgent"),member,null,200).get("totalElements").asInt()).isEqualTo(1);
        assertThat(call(get(search).param("q","incident 100%"),owner,null,200).get("content").get(0).get("id").asText()).isEqualTo(id);
        assertThat(call(get(search).param("q","service request"),member,null,200).get("totalElements").asInt()).isEqualTo(1);
        assertThat(call(get(search).param("ticketType","INCIDENT").param("projectId",another),member,null,200).get("totalElements").asInt()).isZero();
        assertThat(call(get(search).param("size","1").param("page","1"),owner,null,200).get("content").size()).isEqualTo(1);
        call(get(search),outsider,null,404);
        call(get(search).param("ticketType","UNKNOWN"),owner,null,400);
        call(get(search).param("q","x".repeat(201)),owner,null,400);
        String otherWorkspace=call(post("/api/workspaces"),owner,Map.of("name","Other"),201).get("id").asText();
        assertThat(call(get("/api/workspaces/"+otherWorkspace+"/tickets").param("q","checkout"),owner,null,200).get("totalElements").asInt()).isZero();
    }

    @Test void tracksProductionQueueCountsAndDeploymentTimestamp() throws Exception {
        String path=base+"/"+project+"/tasks";
        var body=task("Release","DONE",null);body.put("ticketType","CHANGE_REQUEST");
        JsonNode created=call(post(path),owner,body,201);
        String id=created.get("id").asText(),deployment=path+"/"+id+"/deployment";
        assertThat(created.get("deploymentState").asText()).isEqualTo("NOT_PLANNED");
        call(patch(deployment),owner,Map.of("deploymentState","READY_FOR_PRODUCTION"),200);
        String summary="/api/workspaces/"+workspace+"/deployments/summary";
        assertThat(call(get(summary),member,null,200).get("readyForProduction").asInt()).isEqualTo(1);
        JsonNode deployed=call(patch(deployment),owner,Map.of("deploymentState","DEPLOYED"),200);
        assertThat(deployed.get("deployedAt").isNull()).isFalse();
        assertThat(call(patch(deployment),owner,Map.of("deploymentState","DEPLOYED"),200).get("deployedAt")).isEqualTo(deployed.get("deployedAt"));
        JsonNode counts=call(get(summary),owner,null,200);
        assertThat(counts.get("deployed").asInt()).isEqualTo(1);
        assertThat(counts.get("readyForProduction").asInt()).isZero();
        // Legacy PUT clients preserve both type and deployment metadata.
        JsonNode preserved=call(put(path+"/"+id),member,task("Release notes edited","DONE",null),200);
        assertThat(preserved.get("ticketType").asText()).isEqualTo("CHANGE_REQUEST");
        assertThat(preserved.get("deploymentState").asText()).isEqualTo("DEPLOYED");
        call(get(summary),outsider,null,404);
        call(patch(deployment),owner,Map.of("deploymentState","NOT_PLANNED"),409);
    }

    @Test void enforcesDeploymentPermissionsCompletionAndQueueOrder() throws Exception {
        String path=base+"/"+project+"/tasks";
        String unfinished=call(post(path),owner,task("Unfinished","TODO",null),201).get("id").asText();
        call(patch(path+"/"+unfinished+"/deployment"),owner,Map.of("deploymentState","READY_FOR_PRODUCTION"),400);
        String finished=call(post(path),owner,task("Finished","DONE",null),201).get("id").asText();
        call(patch(path+"/"+finished+"/deployment"),member,Map.of("deploymentState","READY_FOR_PRODUCTION"),403);
        call(patch(path+"/"+finished+"/deployment"),owner,Map.of("deploymentState","DEPLOYED"),409);
        call(patch(path+"/"+finished+"/deployment"),outsider,Map.of("deploymentState","DEPLOYED"),404);
        var unauthorized=task("Create with deployment","DONE",null);unauthorized.put("deploymentState","READY_FOR_PRODUCTION");
        call(post(path),member,unauthorized,403);
    }

    @Test void schedulesWorkspaceDeploymentWindowsAcrossProjectsAndClearsInactiveWindows() throws Exception {
        String firstPath = base + "/" + project + "/tasks";
        String otherProject = call(post(base), owner, Map.of("name", "Infrastructure"), 201).get("id").asText();
        String secondPath = base + "/" + otherProject + "/tasks";
        String first = firstPath + "/" + call(post(firstPath), owner, task("API release", "DONE", null), 201).get("id").asText();
        String second = secondPath + "/" + call(post(secondPath), owner, task("Network rollout", "DONE", null), 201).get("id").asText();
        String suffix = "/deployment/window";
        String calendar = "/api/workspaces/" + workspace + "/deployments/calendar";
        String from = "2027-03-01T00:00:00Z", to = "2027-04-01T00:00:00Z";
        var firstWindow = Map.of("startAt", "2027-02-28T23:00:00Z", "endAt", "2027-03-01T02:00:00Z");
        var secondWindow = Map.of("startAt", "2027-03-01T01:00:00Z", "endAt", "2027-03-01T03:00:00Z");
        var ready = Map.of("deploymentState", "READY_FOR_PRODUCTION");

        call(put(first + suffix), owner, firstWindow, 409);
        call(patch(first + "/deployment"), owner, ready, 200);
        call(patch(second + "/deployment"), owner, ready, 200);
        call(put(first + suffix), member, firstWindow, 403);
        call(put(first + suffix), owner, Map.of("startAt", to, "endAt", from), 400);
        assertThat(call(put(first + suffix), owner, firstWindow, 200).get("deploymentStartAt").asText())
                .isEqualTo(firstWindow.get("startAt"));
        call(put(second + suffix), owner, secondWindow, 200);
        call(put(first), member, task("API release renamed", "DONE", null), 200);

        JsonNode windows = call(get(calendar).param("from", from).param("to", to), member, null, 200);
        assertThat(windows.size()).isEqualTo(2);
        assertThat(windows.get(0).get("title").asText()).isEqualTo("API release renamed");
        assertThat(windows.get(1).get("projectName").asText()).isEqualTo("Infrastructure");
        call(get(calendar).param("from", from).param("to", to), outsider, null, 404);
        call(get(calendar).param("from", to).param("to", from), owner, null, 400);
        assertThat(call(get(calendar).param("from", "2027-03-01T03:00:00Z").param("to", to),
                member, null, 200).size()).isZero();

        call(delete(first + suffix), member, null, 403);
        call(delete(first + suffix), owner, null, 204);
        assertThat(call(patch(second + "/deployment"), owner,
                Map.of("deploymentState", "DEPLOYED"), 200).get("deploymentStartAt").isNull()).isTrue();
        assertThat(call(get(calendar).param("from", from).param("to", to), member, null, 200).size()).isZero();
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
