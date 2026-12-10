const DEFAULT_VERTEX_COLOR = [0.8, 0.8, 0.8]

// Attribute locations shared with the vertex shaders
const ATTRIB_POSITION = 0
const ATTRIB_NORMAL = 1
const ATTRIB_TEXCOORD = 2
const ATTRIB_COLOR = 3

/**
 * Converts one OBJ index (1-based, or negative meaning "from the end")
 * into a 0-based array index.
 */
function objIndex(text, count)
{
    const n = Number(text)
    return n < 0 ? count + n : n - 1
}

// Returns { positions, normals, texcoords, colors, indices, center, radius }
function parseOBJ(text)
{
    const pos = []     // [x,y,z]
    const posColor = [] // [r,g,b] or null, parallel to pos
    const norm = []
    const tex = []

    const positions = []
    const normals = []
    const texcoords = []
    const colors = []
    const indices = []
    const posOfVertex = []   // which v line each output vertex came from
    const needsNormal = []   // true if the file gave no normal for that vertex
    const seen = new Map()

    for(const line of text.split('\n'))
    {
        const t = line.trim().split(/\s+/)
        switch (t[0])
        {
            case 'v':
                pos.push([Number(t[1]), Number(t[2]), Number(t[3])])
                posColor.push(t.length >= 7 ? [Number(t[4]), Number(t[5]), Number(t[6])] : null)
                break
            case 'vn':
                norm.push([Number(t[1]), Number(t[2]), Number(t[3])])
                break
            case 'vt':
                tex.push([Number(t[1]), Number(t[2])])
                break
            case 'f':
            {
                const face = []
                for(let k=1; k<t.length; k+=1)
                {
                    const parts = t[k].split('/')
                    const vi = objIndex(parts[0], pos.length)
                    const ti = parts[1] ? objIndex(parts[1], tex.length) : -1
                    const ni = parts[2] ? objIndex(parts[2], norm.length) : -1
                    const key = vi + '/' + ti + '/' + ni

                    if (!seen.has(key))
                    {
                        seen.set(key, positions.length)
                        positions.push(pos[vi])
                        colors.push(posColor[vi] || DEFAULT_VERTEX_COLOR)
                        
                        // flips to v=0, i.e. the image's top-left pixel
                        texcoords.push(ti >= 0 ? tex[ti] : [0, 1])
                        normals.push(ni >= 0 ? norm[ni] : [0, 0, 0])
                        needsNormal.push(ni < 0)
                        posOfVertex.push(vi)
                    }
                    face.push(seen.get(key))
                }
                // Fan triangulation: first vertex plus each adjacent pair of the rest
                for(let k=1; k+1<face.length; k+=1)
                {
                    indices.push(face[0], face[k], face[k+1])
                }
                break
            }
            // blank lines, comments (#), and anything undocumented are ignored
        }
    }

    if (indices.length === 0) throw Error('OBJ file contains no faces')

    if (needsNormal.includes(true)) generateNormals(positions, normals, indices, posOfVertex, needsNormal)

    const fit = boundingSphere(positions)

    return (
    {
        positions: new Float32Array(positions.flat()),
        normals: new Float32Array(normals.flat()),
        texcoords: new Float32Array(texcoords.flat()),
        colors: new Float32Array(colors.flat()),
        indices: new Uint32Array(indices),
        center: fit.center,
        radius: fit.radius,
    })
}

// Fills in smooth normals for vertices the file did not supply one for.
function generateNormals(positions, normals, indices, posOfVertex, needsNormal)
{
    const sums = new Map()
    for(let i=0; i<indices.length; i+=3)
    {
        const a = positions[indices[i]]
        const b = positions[indices[i+1]]
        const c = positions[indices[i+2]]
        const faceNormal = cross(sub(b, a), sub(c, a))
        for(let k=0; k<3; k+=1)
        {
            const vi = posOfVertex[indices[i+k]]
            sums.set(vi, add(sums.get(vi) || [0, 0, 0], faceNormal))
        }
    }

    for(let i=0; i<normals.length; i+=1)
    {
        if (!needsNormal[i]) continue
        const n = sums.get(posOfVertex[i])
        normals[i] = (n && mag(n) > 0) ? normalize(n) : [0, 0, 1]
    }
}

// Bounding-box center and the largest distance from it to any vertex.
function boundingSphere(positions)
{
    const lo = [Infinity, Infinity, Infinity]
    const hi = [-Infinity, -Infinity, -Infinity]
    for(const p of positions)
    {
        for(let k=0; k<3; k+=1)
        {
            if (p[k] < lo[k]) lo[k] = p[k]
            if (p[k] > hi[k]) hi[k] = p[k]
        }
    }
    const center = mul(add(lo, hi), 0.5)
    let radius = 0
    for(const p of positions)
    {
        radius = Math.max(radius, mag(sub(p, center)))
    }
    return { center: center, radius: radius || 1 }
}

function supplyDataBuffer(data, size, loc)
{
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0)
    gl.enableVertexAttribArray(loc)
    return buf
}


// Uploads a parsed OBJ to the GPU
function setupModel(model)
{
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)

    supplyDataBuffer(model.positions, 3, ATTRIB_POSITION)
    supplyDataBuffer(model.normals, 3, ATTRIB_NORMAL)
    supplyDataBuffer(model.texcoords, 2, ATTRIB_TEXCOORD)
    supplyDataBuffer(model.colors, 3, ATTRIB_COLOR)

    const indexBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indices, gl.STATIC_DRAW)

    const s = 1 / model.radius
    const c = model.center
    return (
    {
        mode: gl.TRIANGLES,
        count: model.indices.length,
        type: gl.UNSIGNED_INT,
        vao: vao,
        fit: m4mul(m4scale(s, s, s), m4trans(-c[0], -c[1], -c[2])),
    })
}
