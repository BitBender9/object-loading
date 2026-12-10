#version 300 es
layout(location=0) in vec4 position;
layout(location=1) in vec3 normal;
layout(location=3) in vec3 color;
uniform mat4 mv;
uniform mat4 p;
out vec3 vnormal;
out vec3 vpos;
out vec3 vcolor;
void main()
{
    vec4 viewpos = mv * position;
    gl_Position = p * viewpos;
    vpos = viewpos.xyz;
    // Rotate normals with the model (course lighting examples use mat3(mv))
    vnormal = mat3(mv) * normal;
    vcolor = color;
}
