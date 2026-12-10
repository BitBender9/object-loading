#version 300 es
layout(location=0) in vec4 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 aTexCoord;
uniform mat4 mv;
uniform mat4 p;
out vec3 vnormal;
out vec3 vpos;
out vec2 vTexCoord;
void main()
{
    vec4 viewpos = mv * position;
    gl_Position = p * viewpos;
    vpos = viewpos.xyz;
    vnormal = mat3(mv) * normal;
    // OBJ has v=0 at the bottom of the image; the image is uploaded top row first
    vTexCoord = vec2(aTexCoord.x, 1.0 - aTexCoord.y);
}
