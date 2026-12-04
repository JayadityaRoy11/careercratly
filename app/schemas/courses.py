from pydantic import BaseModel, Field


class CoursePublic(BaseModel):
    id: str
    title: str
    provider: str
    skill_tag: str
    level: str | None = None
    url: str
    cost: str | None = Field(default=None, description="free | free audit | paid")
    language: str = "en"
    placeholder: bool = False


class ExploreLink(BaseModel):
    provider: str
    url: str


class SkillCourseGroup(BaseModel):
    skill: str
    courses: list[CoursePublic]
    explore_links: list[ExploreLink] = Field(default_factory=list)


class CourseRecommendResponse(BaseModel):
    recommendations: list[SkillCourseGroup]


class ProjectResource(BaseModel):
    title: str
    type: str = Field(description="research | dataset | github | tutorial")
    source: str
    url: str


class ProjectResourcesResponse(BaseModel):
    topic: str
    resources: list[ProjectResource]
